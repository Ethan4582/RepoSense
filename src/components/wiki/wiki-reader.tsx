"use client";

import { fetchPublicWiki } from "~/lib/fetch-public-wiki";
import { getApiBaseUrl } from "~/lib/api-client";

import * as React from "react";
import Link from "next/link";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useUser } from "@clerk/nextjs";
import {
  BookOpen,
  ChevronRight,
  Check,
  FileCode2,
  GitBranch,
  GitCompareArrows,
  GitPullRequest,
  Globe2,
  Loader2,
  Moon,
  Pencil,
  Save,
  Settings,
  Share2,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "~/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/components/ui/popover";
import { cn } from "~/lib/utils";
import { getModelInfo, PROVIDER_METADATA } from "~/lib/providers/catalog";
import type { ProviderId } from "~/lib/providers/types";
import { WikiMarkdown, type CitationTarget } from "./markdown";
import { CodeViewer, type ActiveFile } from "./code-viewer";
import { WikiComposer } from "./wiki-composer";
import { QaHistorySidebar } from "./qa-history-sidebar";
import { WikiQaView } from "./wiki-qa-view";
import { useSmoothStream } from "~/hooks/use-smooth-stream";
import { IndexingLoader } from "~/components/indexing-loader";
import { restoreCitationRanges } from "~/lib/citations";
import { ServerBusyNotice } from "~/components/server-busy-notice";
import { NotificationCenter } from "~/components/notification-center";
import { AccountMenu } from "~/components/account-menu";
import { Input } from "~/components/ui/input";
import { Progress } from "~/components/ui/progress";
import { Separator } from "~/components/ui/separator";
import { RevisionDiff } from "./revision-diff";
import { ApiKeyRequiredCard } from "./api-key-required-card";

interface WikiPageMeta {
  id: string;
  slug: string;
  title: string;
  sectionTitle: string;
  sectionOrder: number;
  pageOrder: number;
  headings?: Array<{ id: string; text: string; level: number }> | null;
  content?: string;
  relevantFiles?: string[];
  updatedAt?: string | null;
  createdAt?: string | null;
}

interface BranchSummary {
  branch: string;
  pageCount: number;
  updatedAt?: string | null;
  commitSha?: string | null;
}

interface WikiProject {
  id: string;
  name: string;
  repoOwner: string;
  repoName: string;
  repoUrl: string;
  isPublicWiki?: boolean;
  lastIndexedAt?: string | null;
  lastIndexedCommitSha?: string | null;
  defaultBranch?: string | null;
  lastIndexedBranch?: string | null;
  activeBranch?: string | null;
  branches?: BranchSummary[];
  chatModel?: string | null;
  chatProvider?: ProviderId | null;
  embeddingProvider?: ProviderId | null;
  isPrivateRepo?: boolean;
  isOwner?: boolean;
  canEdit?: boolean;
  wikiPages: WikiPageMeta[];
}

interface IndexingJob {
  id: string;
  branch?: string;
  status: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";
  currentStep: string;
  processedFiles: number;
  totalFiles: number;
  completedWikiPages: number;
  totalWikiPages: number;
  estimatedSecondsRemaining?: number | null;
  currentDetail?: string | null;
  errorMessage?: string | null;
}

function groupSections(pages: WikiPageMeta[]) {
  const map = new Map<string, WikiPageMeta[]>();
  for (const page of pages) {
    // If a page in the "Overview" section is also titled "Overview", label it "System Introduction" to avoid repetitive double Overview titles
    const adjustedPage =
      page.sectionTitle.trim().toLowerCase() === "overview" &&
      page.title.trim().toLowerCase() === "overview"
        ? { ...page, title: "System Introduction" }
        : page;
    const list = map.get(adjustedPage.sectionTitle) ?? [];
    list.push(adjustedPage);
    map.set(adjustedPage.sectionTitle, list);
  }
  return Array.from(map.entries());
}

export function WikiReader() {
  const params = useParams<{ projectId: string }>();
  const projectId = params.projectId;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const branchParam = searchParams.get("branch");
  const prParam = searchParams.get("pr");
  const questionIdParam = searchParams.get("questionId");
  const isEmbed = searchParams.get("embed") === "true";
  const { isSignedIn } = useUser();

  const [project, setProject] = React.useState<WikiProject | null>(null);
  const [isPublic, setIsPublic] = React.useState(false);
  const [activeSlug, setActiveSlug] = React.useState<string | null>(null);
  const [activePage, setActivePage] = React.useState<WikiPageMeta | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [pageLoading, setPageLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [historySidebarOpen, setHistorySidebarOpen] = React.useState(false);
  const [shareOpen, setShareOpen] = React.useState(false);
  const [visibilityBusy, setVisibilityBusy] = React.useState(false);
  const [indexing, setIndexing] = React.useState<IndexingJob | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [branchInput, setBranchInput] = React.useState("");
  const [branchBusy, setBranchBusy] = React.useState(false);
  const [serverBusy, setServerBusy] = React.useState<{
    message: string;
    retryAt?: string;
  } | null>(null);
  const wasIndexingRef = React.useRef(false);
  const activeBranch =
    project?.activeBranch ?? project?.defaultBranch ?? "main";

  const [question, setQuestion] = React.useState("");
  const [qaOpen, setQaOpen] = React.useState(false);
  const [qaQuestion, setQaQuestion] = React.useState("");
  const [answer, setAnswer] = React.useState("");
  const [scanning, setScanning] = React.useState<
    Array<{ filePath: string; startLine: number; endLine: number }>
  >([]);
  const [qaTurns, setQaTurns] = React.useState<
    Array<{
      id: string;
      question: string;
      answer: string;
      model?: string;
      scanning?: Array<{
        filePath: string;
        startLine: number;
        endLine: number;
      }>;
      qaError?: string | null;
      streaming?: boolean;
    }>
  >([]);
  const [qaError, setQaError] = React.useState<string | null>(null);
  const [streaming, setStreaming] = React.useState(false);
  const [threadId, setThreadId] = React.useState<string | null>(null);
  const [activeFile, setActiveFile] = React.useState<ActiveFile | null>(null);
  const [selectedModel, setSelectedModel] =
    React.useState<string>("gpt-4o-mini");
  const [availableKeys, setAvailableKeys] = React.useState<string[]>([]);
  const [keysLoaded, setKeysLoaded] = React.useState(false);
  const smoothStream = useSmoothStream();

  React.useEffect(() => {
    if (qaOpen && streaming) {
      setAnswer(smoothStream.text);
      setQaTurns((prev) => {
        if (prev.length === 0) return prev;
        const lastIdx = prev.length - 1;
        const updated = [...prev];
        const last = updated[lastIdx]!;
        updated[lastIdx] = {
          ...last,
          answer: smoothStream.text,
          streaming: true,
        };
        return updated;
      });
    }
  }, [qaOpen, streaming, smoothStream.text]);

  // Load question by questionIdParam if present, isolating each question instance
  React.useEffect(() => {
    if (!projectId || !questionIdParam) return;

    const loadQuestion = async () => {
      try {
        let res = await fetch(
          `${getApiBaseUrl()}/api/public/projects/${projectId}/questions/${questionIdParam}`,
        );
        if (!res.ok) {
          res = await fetch(
            `${getApiBaseUrl()}/api/projects/${projectId}/questions/${questionIdParam}`,
            {
              credentials: "include",
            },
          );
        }
        if (!res.ok) return;
        const data = (await res.json()) as {
          question?: {
            id: string;
            question: string;
            answers: string;
            fileReference?: unknown;
          };
        };
        if (data.question) {
          setQaOpen(true);
          setQaQuestion(data.question.question);
          setAnswer(data.question.answers);
          setStreaming(false);
          setThreadId(data.question.id);

          const parsedScans = restoreCitationRanges(
            data.question.fileReference,
            data.question.answers,
          );
          if (parsedScans.length > 0) {
            setScanning(parsedScans);
            setActiveFile({
              filePath: parsedScans[0]!.filePath,
              startLine: parsedScans[0]!.startLine,
              endLine: parsedScans[0]!.endLine,
            });
          }

          setQaTurns([
            {
              id: data.question.id,
              question: data.question.question,
              answer: data.question.answers,
              model: selectedModel,
              scanning: parsedScans,
              streaming: false,
            },
          ]);
        }
      } catch {
        // Fallback or network error
      }
    };
    void loadQuestion();
  }, [questionIdParam, projectId, selectedModel]);

  // Persist turns to sessionStorage whenever updated
  React.useEffect(() => {
    if (!projectId || qaTurns.length === 0) return;
    try {
      sessionStorage.setItem(
        `reposense_qa_turns_${projectId}`,
        JSON.stringify(qaTurns),
      );
    } catch {
      // quota or private mode
    }
  }, [projectId, qaTurns]);

  React.useEffect(() => {
    if (project?.chatModel) {
      setSelectedModel(project.chatModel);
    }
  }, [project?.chatModel]);

  React.useEffect(() => {
    if (!isSignedIn) return;
    fetch(`${getApiBaseUrl()}/api/keys`)
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as {
          keys?: Array<{ provider: string; status: string }>;
        };
        if (data.keys) {
          setAvailableKeys(
            data.keys
              .filter((key) => key.status === "VALID")
              .map((key) => key.provider),
          );
        }
      })
      .catch(() => {})
      .finally(() => setKeysLoaded(true));
  }, [isSignedIn]);

  const selectedProvider = getModelInfo(selectedModel)?.provider;
  const missingKeyProviders = React.useMemo(() => {
    if (!isSignedIn || !keysLoaded) return [];
    const required = [
      selectedProvider ?? project?.chatProvider,
      project?.embeddingProvider,
    ].filter((provider): provider is ProviderId => Boolean(provider));
    return Array.from(new Set(required)).filter(
      (provider) => !availableKeys.includes(provider),
    );
  }, [
    availableKeys,
    isSignedIn,
    keysLoaded,
    project?.chatProvider,
    project?.embeddingProvider,
    selectedProvider,
  ]);

  const answerEndRef = React.useRef<HTMLDivElement | null>(null);
  const scanningRef = React.useRef<
    Array<{ filePath: string; startLine: number; endLine: number }>
  >([]);
  const articleRef = React.useRef<HTMLElement | null>(null);
  const [activeHeadingId, setActiveHeadingId] = React.useState<string | null>(
    null,
  );

  const [isEditing, setIsEditing] = React.useState(
    searchParams.get("mode") === "edit",
  );
  const [editContent, setEditContent] = React.useState("");
  const [editTitle, setEditTitle] = React.useState("");
  const [editHeadings, setEditHeadings] = React.useState<
    Array<{ id: string; text: string; level: number }>
  >([]);
  const [isSavingPage, setIsSavingPage] = React.useState(false);
  const [showEditDiff, setShowEditDiff] = React.useState(false);

  React.useEffect(() => {
    if (activePage?.content !== undefined) {
      setEditContent(activePage.content ?? "");
      setEditTitle(activePage.title ?? "");
      setEditHeadings(activePage.headings ? [...activePage.headings] : []);
      setShowEditDiff(false);
    }
  }, [activePage?.id, activePage?.content, activePage?.title]);

  React.useEffect(() => {
    const container = articleRef.current;
    if (!container) return;

    let ticking = false;
    let headingElements: HTMLElement[] = [];

    const refreshHeadings = () => {
      headingElements = Array.from(
        container.querySelectorAll<HTMLElement>("h2[id], h3[id]"),
      );
    };

    refreshHeadings();

    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          ticking = false;
          if (headingElements.length === 0) {
            refreshHeadings();
          }
          const threshold = container.getBoundingClientRect().top + 96;
          let current = headingElements[0]?.id ?? null;
          for (const heading of headingElements) {
            if (heading.getBoundingClientRect().top <= threshold) {
              current = heading.id;
            } else {
              break;
            }
          }
          setActiveHeadingId((prev) => (prev !== current ? current : prev));
        });
        ticking = true;
      }
    };

    container.addEventListener("scroll", onScroll, { passive: true });
    return () => container.removeEventListener("scroll", onScroll);
  }, [activePage?.slug, activePage?.content]);

  const scrollToHeading = React.useCallback((id: string) => {
    const container = articleRef.current;
    if (!container) return;

    // Search by exact id, or by slug/text fallback
    let target = document.getElementById(id);
    if (!target) {
      const allHeadings = Array.from(
        container.querySelectorAll<HTMLElement>("h2, h3"),
      );
      target =
        allHeadings.find(
          (el) =>
            el.id === id ||
            el.textContent?.trim().toLowerCase() === id.replace(/-/g, " "),
        ) ?? null;
    }

    if (!target) return;

    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const targetOffsetTop =
      targetRect.top - containerRect.top + container.scrollTop - 28;

    container.scrollTo({
      top: Math.max(0, targetOffsetTop),
      behavior: "smooth",
    });
    setActiveHeadingId(id);
    window.history.replaceState(null, "", `#${id}`);
  }, []);

  React.useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const load = async () => {
      setLoading(true);
      setError(null);
      const branchQuery = branchParam
        ? `?branch=${encodeURIComponent(branchParam)}`
        : "";

      try {
        const publicRes = await fetchPublicWiki(
          `${getApiBaseUrl()}/api/public/projects/${projectId}${branchQuery}`,
          signal,
        );
        if (publicRes.ok) {
          const data = (await publicRes.json()) as { project: WikiProject };
          if (signal.aborted) return;
          setIsPublic(true);
          setProject({ ...data.project, isPublicWiki: true, isOwner: false });

          const first =
            data.project.wikiPages.find((p) => p.slug === "overview") ??
            data.project.wikiPages[0];
          setActiveSlug(first?.slug ?? null);
          setActivePage(first ?? null);
          setLoading(false);

          if (isSignedIn && !isEmbed) {
            try {
              const ownerRes = await fetch(
                `${getApiBaseUrl()}/api/projects/${projectId}${branchQuery}`,
                { cache: "no-store" },
              );
              if (ownerRes.ok) {
                const ownerData = (await ownerRes.json()) as {
                  project: WikiProject;
                  isOwner?: boolean;
                  canEdit?: boolean;
                };
                if (!signal.aborted) {
                  setProject((prev) =>
                    prev
                      ? {
                          ...prev,
                          isOwner: ownerData.isOwner ?? false,
                          canEdit: ownerData.canEdit ?? false,
                          isPrivateRepo: ownerData.project.isPrivateRepo,
                          branches: ownerData.project.branches ?? prev.branches,
                          activeBranch:
                            ownerData.project.activeBranch ?? prev.activeBranch,
                        }
                      : prev,
                  );
                }
              }
            } catch {
              // Ownership controls are optional.
            }
          }
          return;
        }

        if (publicRes.status !== 404) {
          throw new Error("Unable to load this wiki. Please try again.");
        }
        if (!isSignedIn || isEmbed) {
          throw new Error("This wiki does not exist or is private.");
        }

        const privateRes = await fetch(
          `${getApiBaseUrl()}/api/projects/${projectId}${branchQuery}`,
          {
            cache: "no-store", signal,
          },
        );
        if (!privateRes.ok) {
          const message =
            privateRes.status === 404
              ? "This wiki does not exist or is private."
              : "Unable to load this wiki.";
          throw new Error(message);
        }

        const data = (await privateRes.json()) as {
          project: WikiProject;
          isOwner?: boolean;
          canEdit?: boolean;
        };
        if (signal.aborted) return;
        setIsPublic(false);
        setProject({
          ...data.project,
          isOwner: data.isOwner ?? true,
          canEdit: data.canEdit ?? data.isOwner ?? true,
        });

        const first =
          data.project.wikiPages.find((p) => p.slug === "overview") ??
          data.project.wikiPages[0];
        setActiveSlug(first?.slug ?? null);
        setActivePage(first ?? null);
        setLoading(false);
      } catch (err) {
        if (!signal.aborted) {
          setError(
            err instanceof Error ? err.message : "Unable to load this wiki.",
          );
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      controller.abort();
    };
  }, [projectId, isSignedIn, isEmbed, reloadKey, branchParam]);

  const wikiPages = project?.wikiPages;
  React.useEffect(() => {
    if (loading || !activeSlug || !wikiPages) return;

    const localPage = wikiPages.find((page) => page.slug === activeSlug);
    if (!isPublic) {
      setPageLoading(false);
      if (localPage) setActivePage(localPage);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    setPageLoading(true);
    void fetchPublicWiki(
      `${getApiBaseUrl()}/api/public/projects/${projectId}/pages/${activeSlug}?branch=${encodeURIComponent(activeBranch)}`,
      signal,
    )
      .then(async (res) => {
        if (!res.ok) throw new Error("Unable to load page.");
        const data = (await res.json()) as { page: WikiPageMeta };
        if (!signal.aborted) setActivePage(data.page);
      })
      .catch(() => {
        if (!signal.aborted) setError("Unable to load page. Please try again.");
      })
      .finally(() => {
        if (!signal.aborted) setPageLoading(false);
      });
    return () => controller.abort();
  }, [activeSlug, wikiPages, isPublic, projectId, activeBranch, loading]);

  React.useEffect(() => {
    if (isEmbed && !loading && (error || !project?.wikiPages.length)) {
      window.parent.postMessage("reposense:wiki-unavailable", window.location.origin);
    }
  }, [isEmbed, loading, error, project]);

  React.useEffect(() => {
    if (!isSignedIn || !project?.isOwner) return;

    const poll = async () => {
      try {
        const res = await fetch(
          `${getApiBaseUrl()}/api/projects/${projectId}/indexing/status?branch=${encodeURIComponent(activeBranch)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { job: IndexingJob | null };
        if (
          data.job &&
          (data.job.status === "QUEUED" || data.job.status === "RUNNING")
        ) {
          wasIndexingRef.current = true;
          setIndexing(data.job);
        } else {
          setIndexing(null);
          if (wasIndexingRef.current) {
            wasIndexingRef.current = false;
            setReloadKey((value) => value + 1);
          }
        }
      } catch {
        // ignore
      }
    };

    void poll();
    const timer = setInterval(() => {
      void poll();
    }, 3000);
    return () => clearInterval(timer);
  }, [isSignedIn, project?.isOwner, projectId, activeBranch]);

  React.useEffect(() => {
    answerEndRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [answer]);

  React.useEffect(() => {
    setThreadId(null);
    setQaOpen(false);
  }, [activeBranch]);

  const sections = React.useMemo(
    () => (project ? groupSections(project.wikiPages) : []),
    [project],
  );

  const openCitation = React.useCallback((target: CitationTarget) => {
    setActiveFile(target);
  }, []);

  const githubRepo = React.useMemo(
    () =>
      project
        ? {
            owner: project.repoOwner,
            repo: project.repoName,
          }
        : undefined,
    [project?.repoOwner, project?.repoName],
  );

  const switchBranch = (branch: string, pullRequestNumber?: number) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("branch", branch);
    if (pullRequestNumber) next.set("pr", String(pullRequestNumber));
    else next.delete("pr");

    setActiveSlug(null);
    setActivePage(null);
    router.replace(`${pathname}?${next.toString()}`);
  };

  const startIndexing = async (target?: {
    branch?: string;
    pullRequestNumber?: number;
  }): Promise<boolean> => {
    setBranchBusy(true);
    try {
      const res = await fetch(
        `${getApiBaseUrl()}/api/projects/${projectId}/indexing/start`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            branch: target?.branch,
            pullRequestNumber: target?.pullRequestNumber,
          }),
        },
      );
      const data = (await res.json()) as {
        job?: IndexingJob;
        error?: string;
        code?: string;
        retryAt?: string;
      };
      if (!res.ok) {
        if (data.code === "SERVER_BUSY") {
          setServerBusy({
            message:
              data.error ??
              "The server is busy right now. Please try again shortly.",
            retryAt: data.retryAt,
          });
          return false;
        }
        toast.error(data.error ?? "Could not start indexing.");
        return false;
      }
      setServerBusy(null);
      if (data.job) {
        setIndexing(data.job);
        if (data.job.branch && data.job.branch !== activeBranch) {
          switchBranch(data.job.branch, target?.pullRequestNumber);
        }
      }
      toast.success("Indexing started.");
      return true;
    } catch {
      toast.error("Could not start indexing.");
      return false;
    } finally {
      setBranchBusy(false);
    }
  };

  const startReindex = async () => {
    const pullRequestNumber =
      prParam && Number.isSafeInteger(Number(prParam))
        ? Number(prParam)
        : undefined;
    await startIndexing({
      branch: pullRequestNumber ? undefined : activeBranch,
      pullRequestNumber,
    });
  };

  const indexRequestedBranch = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = branchInput.trim();
    if (!value) return;

    const prMatch = /^#?(\d+)$/.exec(value);
    const pullRequestNumber = prMatch ? Number(prMatch[1]) : undefined;
    const ok = await startIndexing({
      branch: pullRequestNumber ? undefined : value,
      pullRequestNumber,
    });
    if (ok) setBranchInput("");
  };

  const updateVisibility = async (nextPublic: boolean) => {
    if (!project || visibilityBusy) return;
    setVisibilityBusy(true);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublicWiki: nextPublic }),
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(payload.error ?? "Could not update wiki visibility.");
      }

      if (!nextPublic) {
        setIsPublic(false);
        setProject((prev) => (prev ? { ...prev, isPublicWiki: false } : prev));
        const privateRes = await fetch(
          `${getApiBaseUrl()}/api/projects/${projectId}?branch=${encodeURIComponent(activeBranch)}`,
          { cache: "no-store" },
        );
        if (privateRes.ok) {
          const data = (await privateRes.json()) as {
            project: WikiProject;
            isOwner?: boolean;
            canEdit?: boolean;
          };
          setProject({
            ...data.project,
            isOwner: data.isOwner ?? true,
            canEdit: data.canEdit ?? data.isOwner ?? true,
          });
        }
      } else {
        setIsPublic(true);
        setProject((prev) => (prev ? { ...prev, isPublicWiki: true } : prev));
      }

      toast.success(nextPublic ? "Wiki is now public" : "Wiki is now private");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not update wiki visibility.",
      );
    } finally {
      setVisibilityBusy(false);
    }
  };

  const saveEditedPage = async () => {
    if (!activePage || !project || isSavingPage) return;
    setIsSavingPage(true);
    try {
      // 1. Save currently edited page content & title
      const res = await fetch(
        `${getApiBaseUrl()}/api/projects/${projectId}/pages/${activePage.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editTitle.trim() || activePage.title,
            content: editContent,
          }),
        },
      );

      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(payload.error ?? "Failed to save page changes.");
      }

      const data = (await res.json()) as { page: WikiPageMeta };

      // 2. Persist any sectionTitle or page title updates across the wiki
      const updatedPagesPayload = project.wikiPages.map((p) => ({
        id: p.id,
        sectionTitle: p.sectionTitle,
        sectionOrder: p.sectionOrder,
        pageOrder: p.pageOrder,
      }));

      await fetch(
        `${getApiBaseUrl()}/api/projects/${projectId}/pages/reorder`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pages: updatedPagesPayload }),
        },
      ).catch(() => {});

      setActivePage(data.page);
      setProject((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          wikiPages: prev.wikiPages.map((p) =>
            p.id === data.page.id ? { ...p, ...data.page } : p,
          ),
        };
      });
      setIsEditing(false);
      setShowEditDiff(false);
      toast.success("Page and section changes saved");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save page changes.",
      );
    } finally {
      setIsSavingPage(false);
    }
  };

  const askQuestion = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const text = question.trim();
    if (!text || streaming) return;

    if (!isSignedIn) {
      setQaOpen(true);
      setQaQuestion(text);
      setQaError(
        "Sign in and configure your API key to ask interactive questions on this repository.",
      );
      return;
    }

    if (missingKeyProviders.length > 0) {
      setQaOpen(true);
      setQaQuestion(text);
      setQaError(null);
      return;
    }

    const currentTurnId = `turn-${Date.now()}`;
    setQaOpen(true);
    setQaQuestion(text);
    smoothStream.reset();
    setAnswer("");
    setScanning([]);
    scanningRef.current = [];
    setQaError(null);
    setActiveFile(null);
    setStreaming(true);
    setQuestion("");

    setQaTurns([
      {
        id: currentTurnId,
        question: text,
        answer: "",
        model: selectedModel,
        scanning: [],
        streaming: true,
      },
    ]);

    const qaStartTime = Date.now();
    const MIN_LOADER_MS = 1400; // Uniform minimum duration to enjoy the animation

    try {
      const res = await fetch(
        `${getApiBaseUrl()}/api/projects/${projectId}/qa`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: text,
            threadId: threadId ?? undefined,
            branch: activeBranch,
            chatModel: selectedModel,
            chatProvider: getModelInfo(selectedModel)?.provider,
          }),
        },
      );

      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Could not answer this question.");
      }

      // Wait if response arrived faster than MIN_LOADER_MS
      const elapsed = Date.now() - qaStartTime;
      if (elapsed < MIN_LOADER_MS) {
        await new Promise((resolve) =>
          setTimeout(resolve, MIN_LOADER_MS - elapsed),
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulatedAnswer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const raw of events) {
          const line = raw.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          const payload = JSON.parse(line.slice(6)) as
            | { type: "thread"; threadId: string }
            | {
                type: "scanning";
                filePath: string;
                startLine: number;
                endLine: number;
              }
            | { type: "token"; text: string }
            | { type: "error"; message: string }
            | { type: "done" };

          if (payload.type === "thread") {
            setThreadId(payload.threadId);
            const currentUrl = new URL(window.location.href);
            currentUrl.searchParams.set("questionId", payload.threadId);
            window.history.replaceState(null, "", currentUrl.toString());
          } else if (payload.type === "scanning") {
            if (
              !scanningRef.current.some(
                (item) => item.filePath === payload.filePath,
              )
            ) {
              scanningRef.current = [...scanningRef.current, payload];
              setScanning(scanningRef.current);
              setQaTurns((prev) =>
                prev.map((t) =>
                  t.id === currentTurnId
                    ? { ...t, scanning: scanningRef.current }
                    : t,
                ),
              );
            }
          } else if (payload.type === "token") {
            accumulatedAnswer += payload.text;
            setAnswer(accumulatedAnswer);
            setQaTurns((prev) =>
              prev.map((t) =>
                t.id === currentTurnId
                  ? { ...t, answer: accumulatedAnswer, streaming: true }
                  : t,
              ),
            );
            const firstScan = scanningRef.current[0];
            if (firstScan) {
              setActiveFile(
                (prev) =>
                  prev ?? {
                    filePath: firstScan.filePath,
                    startLine: firstScan.startLine,
                    endLine: firstScan.endLine,
                  },
              );
            }
          } else if (
            payload.type === "done" &&
            "questionId" in payload &&
            (payload as { questionId?: string }).questionId
          ) {
            const qId = (payload as { questionId?: string }).questionId!;
            setThreadId(qId);
            const currentUrl = new URL(window.location.href);
            currentUrl.searchParams.set("questionId", qId);
            window.history.replaceState(null, "", currentUrl.toString());
          } else if (payload.type === "error") {
            setQaError(payload.message);
            setQaTurns((prev) =>
              prev.map((t) =>
                t.id === currentTurnId
                  ? { ...t, qaError: payload.message, streaming: false }
                  : t,
              ),
            );
          }
        }
      }
      setAnswer(accumulatedAnswer);
      setQaTurns((prev) =>
        prev.map((t) =>
          t.id === currentTurnId
            ? { ...t, answer: accumulatedAnswer, streaming: false }
            : t,
        ),
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not answer this question.";
      setQaError(msg);
      setQaTurns((prev) =>
        prev.map((t) =>
          t.id === currentTurnId ? { ...t, qaError: msg, streaming: false } : t,
        ),
      );
    } finally {
      setStreaming(false);
    }
  };

  const onTokenCitation = (target: CitationTarget) => {
    setActiveFile(target);
  };

  if (loading) {
    return (
      <div className="bg-background flex h-screen items-center justify-center">
        <IndexingLoader step="LOADING_REPO" />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="bg-background flex h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <BookOpen className="text-muted-foreground/40 size-10" />
        <div>
          <h1 className="text-lg font-semibold">{error ?? "Wiki not found"}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Try exploring public wikis or adding a repository to your workspace.
          </p>
        </div>
        <Link href="/explore">
          <Button variant="outline" className="gap-2">
            <Globe2 className="size-4" />
            Explore public wikis
          </Button>
        </Link>
      </div>
    );
  }

  const displayHeadings = isEditing
    ? editHeadings
    : (activePage?.headings ?? []);

  const indexingProgress = indexing?.totalFiles
    ? Math.round((indexing.processedFiles / indexing.totalFiles) * 100)
    : 0;

  return (
    <div className="internal-app bg-background flex h-screen flex-col overflow-hidden">
      {/* -- Header -- */}
      <header className="border-border/80 dark:border-neutral-800 relative flex h-14 shrink-0 items-center justify-center border-b px-4 sm:px-8 lg:px-12">
        <div className="border-border/80 dark:border-neutral-800 flex h-full w-full max-w-[1700px] items-center justify-between gap-3 border-x px-4 sm:px-6">
          {/* Left brand segment: logo and text branding only */}
          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href={isSignedIn ? "/dashboard" : "/"}
              className="flex items-center gap-2"
            >
              <img
                src="/logo.png"
                alt="RepoSense"
                className="size-6 rounded-md object-contain"
              />
              <span className="text-foreground text-[16px] font-semibold tracking-tight">
                RepoSense
              </span>
            </Link>
          </div>

          {/* Right actions segment */}
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            {project.canEdit && isSignedIn ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(!isEditing)}
                className="border-border/60 text-foreground hover:bg-muted/40 size-8 rounded-lg p-0 text-xs font-medium xl:h-8 xl:w-auto xl:px-3"
                title={isEditing ? "Return to reading mode" : "Edit wiki"}
              >
                <Pencil />
                <span className="hidden xl:inline">
                  {isEditing ? "Reading Mode" : "Edit Wiki"}
                </span>
              </Button>
            ) : null}
            <Link href={`/pulls?projectId=${project.id}`}>
              <Button
                variant="outline"
                size="sm"
                className="border-border/60 text-foreground hover:bg-muted/40 size-8 rounded-lg p-0 text-xs font-medium xl:h-8 xl:w-auto xl:px-3"
                title="Pull requests"
              >
                <GitPullRequest />
                <span className="hidden xl:inline">Pull Requests</span>
              </Button>
            </Link>
            <Popover open={shareOpen} onOpenChange={setShareOpen}>
              <PopoverTrigger asChild>
                <Button
                  size="sm"
                  className="size-8 p-0 lg:h-8 lg:w-auto lg:px-3"
                  title="Share wiki"
                >
                  <Share2 data-icon="inline-start" />
                  <span className="hidden lg:inline">Share</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="flex w-80 flex-col gap-3 p-3"
              >
                <div>
                  <p className="text-foreground text-xs font-semibold">
                    Share this wiki
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-[11px]">
                    {isPublic
                      ? "Anyone with the link can read this wiki."
                      : "Only you and project members can open this wiki."}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Input
                    readOnly
                    value={
                      typeof window === "undefined" ? "" : window.location.href
                    }
                    className="text-muted-foreground min-w-0 flex-1 font-mono text-xs"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0 text-[11px]"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          window.location.href,
                        );
                        toast.success("Wiki link copied");
                      } catch {
                        toast.error("Could not copy link");
                      }
                    }}
                  >
                    Copy
                  </Button>
                </div>
                {project.isOwner && !project.isPrivateRepo ? (
                  <>
                    <Separator />
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-foreground text-xs font-medium">
                          {isPublic ? "Public wiki" : "Private wiki"}
                        </p>
                        <p className="text-muted-foreground text-[10px]">
                          {isPublic
                            ? "Listed in Explore"
                            : "Hidden from public view"}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        disabled={visibilityBusy}
                        onClick={() => void updateVisibility(!isPublic)}
                      >
                        {visibilityBusy ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : null}
                        {isPublic ? "Make private" : "Make public"}
                      </Button>
                    </div>
                  </>
                ) : null}
                {project.isOwner ? (
                  <Button variant="outline" className="w-full" asChild>
                    <Link href={`/settings/projects/${project.id}`}>
                      <Settings data-icon="inline-start" />
                      Manage access and settings
                    </Link>
                  </Button>
                ) : null}
              </PopoverContent>
            </Popover>
            {isSignedIn ? (
              <div className="flex items-center gap-0.5 sm:ml-1 sm:gap-1">
                <NotificationCenter />
                <AccountMenu />
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {/* -- Indexing progress banner -- */}
      {indexing ? (
        <div className="bg-muted/30 border-border/60 flex shrink-0 items-center gap-3 border-b px-4 py-2 text-xs">
          <Sparkles className="text-primary size-3.5 animate-pulse" />
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="truncate font-medium">
              {indexing.currentDetail ??
                `${indexing.currentStep.replaceAll("_", " ").toLowerCase()} · ${indexing.processedFiles}/${indexing.totalFiles} files`}
            </span>
            <Progress
              value={indexingProgress}
              className="hidden h-1.5 max-w-40 flex-1 sm:block"
            />
          </div>
          <span className="text-muted-foreground shrink-0">
            {indexing.estimatedSecondsRemaining
              ? `~${Math.ceil(indexing.estimatedSecondsRemaining / 60)} min`
              : `${indexingProgress}%`}
          </span>
        </div>
      ) : null}

      {serverBusy ? (
        <div className="border-border/40 border-b px-4 py-3 sm:px-8">
          <ServerBusyNotice
            message={serverBusy.message}
            retryAt={serverBusy.retryAt}
            onRetry={() => void startReindex()}
          />
        </div>
      ) : null}

      {/* -- Body: Symmetric Outer Frame with dashed hairlines, separated by spacing -- */}
      <div className="relative flex min-h-0 flex-1 justify-center overflow-hidden px-4 sm:px-8 lg:px-12">
        <div className="border-border/80 dark:border-neutral-800 relative flex min-h-0 w-full max-w-[1700px] flex-1 overflow-hidden border-x">
          {/* Left column: Wiki Navigation with matching border intersecting the header line */}
          {!qaOpen ? (
            <aside className="bg-muted/25 dark:bg-black/40 border-border/80 dark:border-neutral-800 hidden w-[280px] shrink-0 scrollbar-none flex-col overflow-y-auto border-r px-5 py-6 md:flex">
              <div className="mb-5">
                <div className="text-muted-foreground text-[12px] font-normal">
                  {activePage?.updatedAt
                    ? `Last edited: ${new Date(activePage.updatedAt).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}`
                    : project.lastIndexedAt
                      ? `Last indexed: ${new Date(project.lastIndexedAt).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}`
                      : "Documentation"}
                </div>
              </div>

              <nav className="flex flex-col gap-4">
                {sections.map(([sectionTitle, pages]) => (
                  <div key={sectionTitle} className="flex flex-col gap-1">
                    <div className="text-foreground text-[14px] font-semibold">
                      {isEditing ? (
                        <input
                          value={sectionTitle}
                          onChange={(event) => {
                            setProject((current) =>
                              current
                                ? {
                                    ...current,
                                    wikiPages: current.wikiPages.map((item) =>
                                      item.sectionTitle === sectionTitle
                                        ? {
                                            ...item,
                                            sectionTitle: event.target.value,
                                          }
                                        : item,
                                    ),
                                  }
                                : current,
                            );
                          }}
                          className="w-full min-w-0 bg-transparent text-[14px] font-semibold outline-none"
                        />
                      ) : (
                        sectionTitle
                      )}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      {pages
                        .slice()
                        .sort((a, b) => a.pageOrder - b.pageOrder)
                        .map((page) => {
                          const isActive = page.slug === activeSlug;
                          return (
                            <button
                              key={page.slug}
                              type="button"
                              onClick={() => {
                                setActiveSlug(page.slug);
                                setQaOpen(false);
                              }}
                              className={cn(
                                "relative flex w-full items-center justify-between rounded-md py-1.5 pr-2.5 pl-2.5 text-left text-[14px] transition-all duration-150",
                                isActive
                                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                              )}
                            >
                              {isActive ? (
                                <span className="bg-primary absolute top-1 bottom-1 left-0 w-0.5 rounded-full" />
                              ) : null}
                              {isEditing ? (
                                <input
                                  value={page.title}
                                  onClick={(event) => event.stopPropagation()}
                                  onChange={(event) =>
                                    setProject((current) =>
                                      current
                                        ? {
                                            ...current,
                                            wikiPages: current.wikiPages.map(
                                              (item) =>
                                                item.id === page.id
                                                  ? {
                                                      ...item,
                                                      title: event.target.value,
                                                    }
                                                  : item,
                                            ),
                                          }
                                        : current,
                                    )
                                  }
                                  className="w-full min-w-0 bg-transparent text-[14px] outline-none"
                                />
                              ) : (
                                <span className="line-clamp-2 leading-snug">
                                  {page.title}
                                </span>
                              )}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                ))}
              </nav>
            </aside>
          ) : null}

          {/* Main content column: 880px to 920px max width, centered with 48px to 64px empty gutters */}
          <main
            style={{ transition: "all 200ms ease" }}
            className="relative flex min-w-0 flex-1 flex-col overflow-hidden"
          >
            {qaOpen ? (
              <WikiQaView
                projectId={projectId}
                projectName={project.name}
                repoOwner={project.repoOwner}
                repoName={project.repoName}
                commitSha={project.lastIndexedCommitSha}
                activeBranch={activeBranch}
                question={qaQuestion}
                selectedModel={selectedModel}
                answer={answer}
                scanning={scanning}
                qaError={qaError}
                streaming={streaming}
                turns={qaTurns}
                activeFile={activeFile}
                isSignedIn={Boolean(isSignedIn)}
                onOpenHistory={() => setHistorySidebarOpen(true)}
                onBack={() => {
                  setQaOpen(false);
                  const currentUrl = new URL(window.location.href);
                  currentUrl.searchParams.delete("questionId");
                  window.history.replaceState(null, "", currentUrl.toString());
                }}
                onCitation={onTokenCitation}
                onSelectFile={setActiveFile}
                answerEndRef={answerEndRef}
                composerProps={{
                  question,
                  onQuestionChange: setQuestion,
                  onSubmit: () => void askQuestion(),
                  streaming,
                  repoName: `${project.repoOwner}/${project.repoName}`,
                  selectedModel,
                  onModelSelect: setSelectedModel,
                  availableKeys,
                }}
                missingKeyProviders={missingKeyProviders}
              />
            ) : (
              <div className="flex min-h-0 flex-1 overflow-hidden">
                {/* Documentation article - scrollable, centered with comfortable margins */}
                <article
                  ref={articleRef}
                  style={{
                    willChange: "scroll-position",
                    WebkitOverflowScrolling: "touch",
                  }}
                  className={cn(
                    "min-w-0 flex-1 scrollbar-none overflow-y-auto pb-[136px] overscroll-contain scroll-smooth",
                    isEmbed
                      ? "px-6 pt-6 sm:px-10"
                      : "px-6 sm:px-12 lg:px-16 pt-8",
                  )}
                >
                  <div
                    className={cn(
                      "mx-auto w-full",
                      isEmbed ? "max-w-4xl" : "max-w-[900px]",
                    )}
                  >
                    {indexing &&
                    (!activePage?.content || project.wikiPages.length === 0) ? (
                      <div className="flex min-h-[380px] w-full items-center justify-center py-16">
                        <IndexingLoader
                          step={indexing.currentStep}
                          detail={indexing.currentDetail}
                        />
                      </div>
                    ) : pageLoading && !activePage?.content ? (
                      <div className="flex min-h-[380px] w-full items-center justify-center py-16">
                        <IndexingLoader step="LOADING_REPO" />
                      </div>
                    ) : activePage?.content ? (
                      <>
                        {/* Mobile Wiki Page Navigation (hidden on desktop) */}
                        <div className="mb-4 md:hidden">
                          <details className="border-border/80 dark:border-neutral-800 bg-muted/20 rounded-lg border px-3.5 py-2 text-xs">
                            <summary className="text-foreground flex cursor-pointer items-center justify-between font-medium select-none">
                              <span className="truncate pr-2">
                                {activePage.title}
                              </span>
                              <ChevronRight className="size-3.5 shrink-0 transition-transform duration-150 group-open:rotate-90" />
                            </summary>
                            <div className="mt-2.5 space-y-1 border-border/50 border-t pt-2">
                              {project.wikiPages.map((page) => (
                                <button
                                  key={page.slug}
                                  type="button"
                                  onClick={() => setActiveSlug(page.slug)}
                                  className={cn(
                                    "w-full rounded px-2 py-1.5 text-left text-xs transition-colors",
                                    page.slug === activeSlug
                                      ? "bg-primary/10 text-primary font-medium"
                                      : "text-muted-foreground hover:text-foreground",
                                  )}
                                >
                                  {page.title}
                                </button>
                              ))}
                            </div>
                          </details>
                        </div>
                        {activePage.relevantFiles &&
                        activePage.relevantFiles.length > 0 ? (
                          <details className="group border-border/40 bg-muted/10 hover:bg-muted/20 mb-6 rounded-lg border px-4 py-2.5 text-xs transition-colors">
                            <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer items-center gap-2 text-[14px] font-normal transition-colors select-none">
                              <ChevronRight className="size-3.5 transition-transform duration-150 group-open:rotate-90" />
                              <span>Relevant source files</span>
                              <span className="bg-muted/80 text-muted-foreground rounded-full px-2 py-0.5 text-[11px] font-medium">
                                {activePage.relevantFiles.length}
                              </span>
                            </summary>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {activePage.relevantFiles.map((path) => (
                                <button
                                  key={path}
                                  type="button"
                                  onClick={() => {
                                    setActiveFile({ filePath: path });
                                    setQaOpen(true);
                                  }}
                                  className="border-border/50 bg-background text-muted-foreground hover:bg-muted hover:text-foreground inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[12px] transition-colors"
                                >
                                  <FileCode2 className="size-3 shrink-0" />
                                  {path}
                                </button>
                              ))}
                            </div>
                          </details>
                        ) : null}

                        {/* Mobile ToC (hidden on desktop) */}
                        {(activePage.headings?.length ?? 0) >= 2 ? (
                          <details className="border-border/40 bg-muted/10 mb-6 rounded-lg border px-4 py-2.5 text-xs xl:hidden">
                            <summary className="text-foreground cursor-pointer text-[14px] font-medium select-none">
                              On this page
                            </summary>
                            <div className="mt-3 space-y-2">
                              {(activePage.headings ?? []).map((heading) => (
                                <a
                                  key={heading.id}
                                  href={`#${heading.id}`}
                                  onClick={(event) => {
                                    event.preventDefault();
                                    scrollToHeading(heading.id);
                                  }}
                                  className={cn(
                                    "text-muted-foreground hover:text-foreground block text-[14px] transition-colors",
                                    heading.level === 2
                                      ? "font-medium"
                                      : "pl-3 text-[13px]",
                                    activeHeadingId === heading.id &&
                                      "text-foreground font-medium",
                                  )}
                                >
                                  {heading.text}
                                </a>
                              ))}
                            </div>
                          </details>
                        ) : null}

                        {isEditing ? (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between gap-3 border-b pb-4">
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                placeholder="Page title"
                                className="text-foreground w-full bg-transparent text-[30px] leading-tight font-bold tracking-tight outline-none"
                              />
                              <div className="flex shrink-0 items-center gap-2">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    setShowEditDiff((current) => !current)
                                  }
                                >
                                  <GitCompareArrows data-icon="inline-start" />
                                  {showEditDiff ? "Hide diff" : "Preview diff"}
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setIsEditing(false);
                                    setShowEditDiff(false);
                                    setEditContent(activePage.content ?? "");
                                    setEditTitle(activePage.title ?? "");
                                    setEditHeadings(
                                      activePage.headings
                                        ? [...activePage.headings]
                                        : [],
                                    );
                                  }}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isSavingPage}
                                  onClick={() => void saveEditedPage()}
                                >
                                  {isSavingPage ? (
                                    <Loader2 className="size-3.5 animate-spin" />
                                  ) : (
                                    <Save className="size-3.5" />
                                  )}
                                  <span>Save</span>
                                </Button>
                              </div>
                            </div>
                            <textarea
                              value={editContent}
                              onChange={(e) => setEditContent(e.target.value)}
                              placeholder="Write markdown documentation here..."
                              rows={28}
                              className="border-border/50 bg-muted/10 text-foreground focus:border-border w-full resize-y rounded-lg border p-4 font-mono text-sm leading-relaxed outline-none"
                            />
                            {showEditDiff ? (
                              <RevisionDiff
                                previous={activePage.content ?? ""}
                                current={editContent}
                              />
                            ) : null}
                          </div>
                        ) : (
                          <WikiMarkdown
                            content={activePage.content}
                            onCitation={openCitation}
                            githubRepo={githubRepo}
                            commitSha={project.lastIndexedCommitSha}
                            branch={activeBranch}
                          />
                        )}
                      </>
                    ) : (
                      <div className="border-border/40 rounded-xl border border-dashed p-12 text-center">
                        <BookOpen className="text-muted-foreground/40 mx-auto mb-3 size-8" />
                        <h2 className="text-base font-semibold">
                          This wiki has no pages yet
                        </h2>
                        <p className="text-muted-foreground mt-1 text-xs">
                          Add your API key in Settings, then start indexing to
                          generate documentation.
                        </p>
                        {project.isOwner && isSignedIn ? (
                          <Button
                            className="mt-4 gap-2"
                            size="sm"
                            onClick={startReindex}
                            disabled={Boolean(indexing) || branchBusy}
                          >
                            <Sparkles className="size-3.5" />
                            Generate wiki
                          </Button>
                        ) : null}
                      </div>
                    )}
                  </div>
                </article>

                {/* Floating composer � pinned to bottom of content column */}
                <div className="pointer-events-none fixed right-0 bottom-6 left-0 z-30 flex justify-center px-4">
                  <div
                    className={cn(
                      "pointer-events-auto w-full",
                      isEmbed ? "max-w-4xl" : "max-w-[760px]",
                    )}
                  >
                    {isSignedIn &&
                    keysLoaded &&
                    missingKeyProviders.length > 0 ? (
                      <ApiKeyRequiredCard
                        providers={missingKeyProviders}
                        compact
                      />
                    ) : (
                      <WikiComposer
                        question={question}
                        onQuestionChange={setQuestion}
                        onSubmit={() => void askQuestion()}
                        streaming={streaming}
                        repoName={`${project.repoOwner}/${project.repoName}`}
                        selectedModel={selectedModel}
                        onModelSelect={setSelectedModel}
                        availableKeys={availableKeys}
                        placeholder={
                          qaOpen ? "Ask a follow-up question..." : undefined
                        }
                      />
                    )}
                  </div>
                </div>

                {/* Right "On this page" panel */}
                {displayHeadings.length >= 2 ? (
                  <aside className="bg-muted/25 dark:bg-black/40 border-border/80 dark:border-neutral-800 hidden w-[270px] shrink-0 scrollbar-none overflow-y-auto border-l p-6 min-[1100px]:block">
                    <div className="sticky top-6">
                      <div className="text-foreground mb-3 text-[17px] font-bold">
                        On this page
                      </div>
                      <div className="space-y-[9px]">
                        {displayHeadings.map((heading, idx) =>
                          isEditing ? (
                            <input
                              key={heading.id}
                              value={heading.text}
                              onChange={(event) => {
                                const newText = event.target.value;
                                setEditHeadings((prev) =>
                                  prev.map((h, i) =>
                                    i === idx ? { ...h, text: newText } : h,
                                  ),
                                );
                                setEditContent((value) =>
                                  value.replace(
                                    new RegExp(
                                      `^(#{${heading.level}}\\s+)${heading.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                                      "m",
                                    ),
                                    `$1${newText}`,
                                  ),
                                );
                              }}
                              className={cn(
                                "text-muted-foreground w-full bg-transparent text-[14px] outline-none",
                                heading.level === 3 ? "pl-[14px]" : "",
                              )}
                            />
                          ) : (
                            <a
                              key={heading.id}
                              href={`#${heading.id}`}
                              onClick={(event) => {
                                event.preventDefault();
                                scrollToHeading(heading.id);
                              }}
                              className={cn(
                                "relative block text-[14px] leading-snug transition-colors",
                                heading.level === 3 ? "pl-[14px]" : "",
                                activeHeadingId === heading.id
                                  ? "text-foreground font-medium"
                                  : "text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {activeHeadingId === heading.id ? (
                                <span className="bg-primary absolute top-1 bottom-1 -left-3 w-0.5 rounded-full" />
                              ) : null}
                              {heading.text}
                            </a>
                          ),
                        )}
                      </div>
                    </div>
                  </aside>
                ) : null}
              </div>
            )}
          </main>
        </div>

        {/* Code Viewer Drawer / Overlay when citation or file is clicked */}
        {activeFile && !qaOpen ? (
          <div className="border-border/50 bg-background/95 animate-in slide-in-from-right fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l shadow-2xl backdrop-blur-xl duration-200">
            <div className="flex h-full flex-col">
              <CodeViewer
                projectId={projectId}
                branch={activeBranch}
                file={activeFile}
                onClose={() => setActiveFile(null)}
                className="h-full border-none shadow-none"
              />
            </div>
          </div>
        ) : null}

        {/* Dedicated QA History Sidebar */}
        <QaHistorySidebar
          projectId={projectId}
          projectName={project.name}
          activeQuestionId={threadId ?? questionIdParam}
          open={historySidebarOpen}
          onClose={() => setHistorySidebarOpen(false)}
          onSelectQuestion={(selectedId) => {
            setHistorySidebarOpen(false);
            router.push(`/wiki/${projectId}?questionId=${selectedId}`);
          }}
        />
      </div>

    </div>
  );
}
