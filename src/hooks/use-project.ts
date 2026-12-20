"use client";

import { useAuth } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import * as React from "react";
import { api } from "~/trpc/react";
import { useLocalStorage } from "usehooks-ts";

const useProject = () => {
  const { isLoaded, isSignedIn } = useAuth();
  const pathname = usePathname();
  const isAuthRoute = pathname === "/sync-user" ||
    pathname === "/sign-in" || pathname.startsWith("/sign-in/") ||
    pathname === "/sign-up" || pathname.startsWith("/sign-up/");
  const {
    data: projects,
    refetch: refetchProjects,
    isLoading,
    isError,
    error,
  } = api.project.getProjects.useQuery(undefined, {
    enabled: isLoaded && isSignedIn && !isAuthRoute,
    refetchInterval: 3000,
    refetchOnWindowFocus: true,
  });
  const [projectId, setProjectId] = useLocalStorage<string | null>(
    "projectId",
    null,
  );

  // Match selected project, or default to the first available project
  const project = React.useMemo(() => {
    if (!projects || projects.length === 0) return undefined;
    const found = projects.find((p) => p.id === projectId);
    return found ?? projects[0];
  }, [projects, projectId]);

  // Keep stored projectId in sync with resolved project
  React.useEffect(() => {
    if (projects?.length === 0 && projectId !== null) {
      setProjectId(null);
    } else if (project && project.id !== projectId) {
      setProjectId(project.id);
    }
  }, [projects, project, projectId, setProjectId]);

  return {
    projects,
    project,
    projectId: project?.id ?? projectId,
    setProjectId,
    refetchProjects,
    isLoading,
    isError,
    error,
  };
};

export default useProject;
