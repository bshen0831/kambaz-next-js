"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useCourseAccess } from "../users";

// Manage Class screen: the instructor check and the tab bar, shared by every Manage Class tab
export default function ManageClassLayout({ children }: Readonly<{ children: ReactNode }>) {
    const { cid } = useParams<{ cid: string }>();
    const pathname = usePathname() ?? "";
    const access = useCourseAccess(cid);
    const base = `/courses/${cid}/pazza/manage-class`;

    // Only this course's instructors may see this screen, even if the URL is typed in directly
    if (!access.instructor) {
        return (
            <div id="wd-pazza-manage-class-screen" className="wd-pazza-mcs">
                <h2 className="wd-pazza-form-title">Manage Class</h2>
                <p className="wd-pazza-error">Only instructors of this course can access Manage Class.</p>
                <Link href={`/courses/${cid}/pazza`} className="wd-pazza-link">
                    Back to Q &amp; A
                </Link>
            </div>
        );
    }

    const tabs = [{ href: `${base}/folders`, label: "Manage Folders", id: "wd-pazza-manage-folders-tab" }];

    return (
        <div id="wd-pazza-manage-class-screen" className="wd-pazza-mcs">
            <nav className="wd-pazza-mcs-tabs" aria-label="Manage Class">
                {tabs.map((tab) => {
                    const active = pathname.startsWith(tab.href);
                    return (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            id={tab.id}
                            aria-current={active ? "page" : undefined}
                            className={`wd-pazza-mcs-tab ${active ? "wd-active" : ""}`}
                        >
                            {tab.label}
                        </Link>
                    );
                })}
            </nav>
            {children}
        </div>
    );
}
