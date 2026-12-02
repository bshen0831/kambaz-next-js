"use client";

import { ReactNode, useEffect } from "react";
import { useParams, usePathname } from "next/navigation";
import "./pazza.css";
import PazzaNavBar from "./components/PazzaNavBar";
import FolderFilters from "./components/FolderFilters";
import PostListSidebar from "./components/PostListSidebar";
import { useAccountContext } from "../../../account/AccountContext";
import { usePazzaStore } from "../../../store/pazzaStore";
import { useEnrollmentsStore } from "../../../store/enrollmentsStore";
import * as enrollmentsClient from "../../../enrollments/client";

export default function PazzaLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const { cid } = useParams<{ cid: string }>();
  const pathname = usePathname() ?? "";
  const isManageClass = pathname.includes("/manage-class");
  const { currentUser } = useAccountContext();
  const userId = currentUser?._id;
  const loadCourse = usePazzaStore((state) => state.loadCourse);
  const error = usePazzaStore((state) => state.error);
  const clearError = usePazzaStore((state) => state.clearError);
  const setEnrollments = useEnrollmentsStore((state) => state.setEnrollments);

  // Restore the saved folder filter and sidebar state (localStorage) once in the browser.
  // Runs before the course finishes loading, so loadCourse can still clear a deleted folder.
  useEffect(() => {
    void usePazzaStore.persist.rehydrate();
  }, []);

  // Load this course's posts, folders and people from the server. Reloading when the user
  // changes also picks up what others have posted since.
  useEffect(() => {
    void loadCourse(cid);
  }, [cid, userId, loadCourse]);

  // Membership comes from the signed-in user's enrollments. Only the Dashboard used to load
  // them, so opening Pazza directly (or reloading the page) made everyone a non-member.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    enrollmentsClient
      .findEnrollmentsForUser("current")
      .then((enrollments) => {
        if (!cancelled) setEnrollments(enrollments);
      })
      .catch(() => {
        // not signed in on the server: leave enrollments as they are
      });
    return () => {
      cancelled = true;
    };
  }, [userId, setEnrollments]);

  return (
    <div id="wd-pazza" className="wd-pazza">
      <PazzaNavBar />
      {error && (
        <div className="wd-pazza-error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="wd-pazza-link-btn" onClick={clearError}>
            Dismiss
          </button>
        </div>
      )}
      {isManageClass ? (
        <main id="wd-pazza-manage-class" className="wd-pazza-manage-class">
          {children}
        </main>
      ) : (
        <>
          <FolderFilters />
          <div className="wd-pazza-qa-body">
            <PostListSidebar />
            <main id="wd-pazza-post-screen" className="wd-pazza-post-screen">
              {children}
            </main>
          </div>
        </>
      )}
    </div>
  );
}
