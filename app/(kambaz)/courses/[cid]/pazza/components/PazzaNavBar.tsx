"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useCoursesStore, type Course } from "../../../../store/coursesStore";
import { useAccountContext } from "../../../../account/AccountContext";
import * as coursesClient from "../../../client";
import { displayName, useCourseAccess } from "../users";

export default function PazzaNavBar() {
    const { cid } = useParams<{ cid: string }>();
    const pathname = usePathname() ?? "";
    const storedCourse = useCoursesStore((state) => state.courses.find((c) => c._id === cid));
    // Only the Dashboard loads the course list, so after a reload or a bookmark the course
    // isn't there: ask the server for this one course instead
    const [fetchedCourse, setFetchedCourse] = useState<Course | null>(null);
    const course = storedCourse ?? (fetchedCourse?._id === cid ? fetchedCourse : undefined);
    const { currentUser } = useAccountContext();

    useEffect(() => {
        if (storedCourse) return;
        let cancelled = false;
        coursesClient
            .findCourseById(cid)
            .then((found: Course) => {
                if (!cancelled) setFetchedCourse(found);
            })
            .catch(() => {
                // unknown course or server unreachable: keep showing the course id
            });
        return () => {
            cancelled = true;
        };
    }, [cid, storedCourse]);
    const access = useCourseAccess(cid);

    const base = `/courses/${cid}/pazza`;
    const isManageClass = pathname.includes("/manage-class");

    return (
        <nav id="wd-pazza-navbar" className="wd-pazza-navbar">
            <Link href={base} id="wd-pazza-logo" className="wd-pazza-logo">
                pazza
            </Link>

            <span id="wd-pazza-course" className="wd-pazza-course">
                {course ? course.number || course.name : cid}
            </span>

            <Link
                href={base}
                id="wd-pazza-qa-tab"
                className={`wd-pazza-tab ${isManageClass ? "" : "wd-active"}`}
            >
                Q &amp; A
            </Link>

            {access.instructor && (
                <Link
                    href={`${base}/manage-class`}
                    id="wd-pazza-manage-class-tab"
                    className={`wd-pazza-tab ${isManageClass ? "wd-active" : ""}`}
                >
                    Manage Class
                </Link>
            )}

            <span id="wd-pazza-user" className="wd-pazza-user">
                {currentUser ? displayName(currentUser) : "Not signed in"}
            </span>
        </nav>
    );
}
