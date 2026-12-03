"use client";

import { useParams } from "next/navigation";
import { useAccountContext, type User } from "../../../account/AccountContext";
import { usePazzaStore, type Post, type Role } from "../../../store/pazzaStore";
import type { Person } from "../../../users/client";
import { canSeePost, useCourseAccess, usePeople, userRole } from "./users";

// "Responses" = answers + follow-up discussions + replies written by that role.
// Answers only count on questions: a question edited into a note keeps its answers, but they're hidden.
function countResponses(posts: Post[], role: Role, currentUser: User | null, people: Person[]) {
    const byRole = (author: string) => userRole(author, currentUser, people) === role;
    let count = 0;
    for (const post of posts) {
        if (post.type === "QUESTION") {
            count += role === "INSTRUCTOR" ? post.instructorAnswers.length : post.studentAnswers.length;
        }
        for (const discussion of post.discussions) {
            if (byRole(discussion.author)) count++;
            count += discussion.replies.filter((reply) => byRole(reply.author)).length;
        }
    }
    return count;
}

export default function ClassAtAGlance() {
    const { cid } = useParams<{ cid: string }>();
    const { currentUser } = useAccountContext();
    const allPosts = usePazzaStore((state) => state.posts);
    const people = usePeople(cid);
    const access = useCourseAccess(cid);

    // only this course's posts that the current user is allowed to see
    const posts = allPosts.filter((post) => post.course === cid && canSeePost(post, currentUser, access));

    const unreadPosts = currentUser
        ? posts.filter((post) => !post.readBy.includes(currentUser._id)).length
        : null;
    const unansweredPosts = posts.filter(
        (post) =>
            post.type === "QUESTION" &&
            post.studentAnswers.length === 0 &&
            post.instructorAnswers.length === 0,
    ).length;
    const instructorResponses = countResponses(posts, "INSTRUCTOR", currentUser, people);
    const studentResponses = countResponses(posts, "STUDENT", currentUser, people);
    const studentsEnrolled = people.filter((person) => person.role === "STUDENT").length;

    return (
        <div id="wd-pazza-class-at-a-glance">
            <h2 className="wd-pazza-cgs-title">Class at a Glance</h2>

            <div className="wd-pazza-cgs-status">
                {unreadPosts === null ? (
                    <p className="wd-pazza-cgs-badge wd-warn">sign in to see unread posts</p>
                ) : (
                    <p className={`wd-pazza-cgs-badge ${unreadPosts === 0 ? "wd-ok" : "wd-warn"}`}>
                        {unreadPosts === 0 ? "no unread posts" : `${unreadPosts} unread posts`}
                    </p>
                )}
                <p className={`wd-pazza-cgs-badge ${unansweredPosts === 0 ? "wd-ok" : "wd-warn"}`}>
                    {unansweredPosts === 0 ? "no unanswered posts" : `${unansweredPosts} unanswered posts`}
                </p>
            </div>

            <section className="wd-pazza-card">
                <header className="wd-pazza-card-header">Statistics</header>
                <dl className="wd-pazza-cgs-stats">
                    <dt>Total posts</dt>
                    <dd>{posts.length}</dd>
                    <dt>Instructors&apos; responses</dt>
                    <dd>{instructorResponses}</dd>
                    <dt>Students&apos; responses</dt>
                    <dd>{studentResponses}</dd>
                    <dt>Students enrolled</dt>
                    <dd>{studentsEnrolled}</dd>
                </dl>
            </section>
        </div>
    );
}
