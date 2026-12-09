"use client";

import { useState } from "react";
import { usePazzaStore, type Discussion, type Entry, type Post, type Reply } from "../../../../store/pazzaStore";
import { useAccountContext } from "../../../../account/AccountContext";
import { canModify, useCourseAccess, usePeople, userName, userRole, type CourseAccess } from "../users";
import type { Person } from "../../../../users/client";
import ActionsMenu from "./ActionsMenu";
import RoleTag from "./RoleTag";
import RichText from "./RichText";
import TextComposer from "./TextComposer";
import TimeStamp from "./TimeStamp";

export default function FollowupDiscussions({ post }: { post: Post }) {
    const { currentUser } = useAccountContext();
    const addDiscussion = usePazzaStore((state) => state.addDiscussion);
    const access = useCourseAccess(post.course);

    return (
        <section id="wd-pazza-followups" className="wd-pazza-card">
            <header className="wd-pazza-card-header">Followup Discussions</header>

            <div className="wd-pazza-card-body">
                {post.discussions.length === 0 && (
                    <p className="wd-pazza-empty">No followup discussions yet.</p>
                )}

                {post.discussions.map((discussion) => (
                    <DiscussionItem key={discussion._id} post={post} discussion={discussion} />
                ))}

                {currentUser && access.member ? (
                    <TextComposer
                        label="Start a new followup discussion"
                        placeholder="Compose a new followup discussion"
                        submitLabel="Start Discussion"
                        onSubmit={(content) => addDiscussion(post._id, currentUser._id, content)}
                    />
                ) : (
                    <p className="wd-pazza-empty">
                        {currentUser
                            ? "Only people enrolled in this course can start followup discussions."
                            : "Sign in to start a followup discussion."}
                    </p>
                )}
            </div>
        </section>
    );
}

function DiscussionItem({ post, discussion }: { post: Post; discussion: Discussion }) {
    const postId = post._id;
    const access = useCourseAccess(post.course);
    const people = usePeople(post.course);
    const { currentUser } = useAccountContext();
    const updateDiscussion = usePazzaStore((state) => state.updateDiscussion);
    const deleteDiscussion = usePazzaStore((state) => state.deleteDiscussion);
    const addReply = usePazzaStore((state) => state.addReply);
    const updateReply = usePazzaStore((state) => state.updateReply);
    const deleteReply = usePazzaStore((state) => state.deleteReply);

    const statusName = `wd-pazza-status-${discussion._id}`;
    // the member who started the discussion (or an instructor) marks it resolved
    const canResolve = canModify(discussion.author, currentUser, access);

    return (
        <div className={`wd-pazza-discussion ${discussion.resolved ? "wd-resolved" : ""}`}>
            <div className="wd-pazza-discussion-status">
                <label>
                    <input
                        type="radio"
                        name={statusName}
                        checked={discussion.resolved}
                        disabled={!canResolve}
                        onChange={() => updateDiscussion(postId, discussion._id, { resolved: true })}
                    />{" "}
                    Resolved
                </label>
                <label>
                    <input
                        type="radio"
                        name={statusName}
                        checked={!discussion.resolved}
                        disabled={!canResolve}
                        onChange={() => updateDiscussion(postId, discussion._id, { resolved: false })}
                    />{" "}
                    Unresolved
                </label>
            </div>

            <Message
                entry={discussion}
                access={access}
                people={people}
                itemName="followup discussion"
                onSave={(content) => updateDiscussion(postId, discussion._id, { content })}
                onDelete={() => deleteDiscussion(postId, discussion._id)}
            />

            {repliesTo(discussion.replies, null).map((reply) => (
                <ReplyItem
                    key={reply._id}
                    reply={reply}
                    allReplies={discussion.replies}
                    access={access}
                    people={people}
                    onAdd={async (content, parent) =>
                        !!currentUser && addReply(postId, discussion._id, currentUser._id, content, parent)
                    }
                    onSave={(replyId, content) => updateReply(postId, discussion._id, replyId, content)}
                    onDelete={(replyId) => deleteReply(postId, discussion._id, replyId)}
                />
            ))}

            {currentUser && access.member && (
                <div className="wd-pazza-reply-input">
                    <TextComposer
                        label="Reply to this followup discussion"
                        hideLabel
                        minHeight={40}
                        placeholder="Reply to this followup discussion"
                        submitLabel="Reply"
                        onSubmit={(content) => addReply(postId, discussion._id, currentUser._id, content)}
                    />
                </div>
            )}
        </div>
    );
}

// The replies directly under a reply (parent = its _id) or under the discussion (parent = null).
// A reply whose parent no longer exists is shown directly under the discussion.
function repliesTo(replies: Reply[], parent: string | null) {
    const ids = new Set(replies.map((reply) => reply._id));
    return replies.filter((reply) => {
        const shownUnder = reply.parent && ids.has(reply.parent) ? reply.parent : null;
        return shownUnder === parent;
    });
}

// One reply, a Reply button that opens a field to answer it, and its own replies (nested)
function ReplyItem({
    reply,
    allReplies,
    access,
    people,
    onAdd,
    onSave,
    onDelete,
}: {
    reply: Reply;
    allReplies: Reply[];
    access: CourseAccess;
    people: Person[];
    onAdd: (content: string, parent: string) => Promise<boolean>;
    onSave: (replyId: string, content: string) => Promise<boolean>;
    onDelete: (replyId: string) => void;
}) {
    const { currentUser } = useAccountContext();
    const [replying, setReplying] = useState(false);
    const children = repliesTo(allReplies, reply._id);

    return (
        <div className="wd-pazza-reply">
            <Message
                entry={reply}
                access={access}
                people={people}
                itemName={children.length > 0 ? "reply and the replies under it" : "reply"}
                onSave={(content) => onSave(reply._id, content)}
                onDelete={() => onDelete(reply._id)}
            />

            {currentUser &&
                access.member &&
                (replying ? (
                    <div className="wd-pazza-reply-input">
                        <TextComposer
                            label={`Reply to ${userName(reply.author, currentUser, people)}`}
                            hideLabel
                            minHeight={40}
                            placeholder="Reply to this reply"
                            submitLabel="Reply"
                            onSubmit={async (content) => {
                                const saved = await onAdd(content, reply._id);
                                if (saved) setReplying(false);
                                return saved;
                            }}
                            onCancel={() => setReplying(false)}
                        />
                    </div>
                ) : (
                    <button
                        type="button"
                        className="wd-pazza-link-btn wd-pazza-reply-btn"
                        onClick={() => setReplying(true)}
                    >
                        Reply
                    </button>
                ))}

            {children.map((child) => (
                <ReplyItem
                    key={child._id}
                    reply={child}
                    allReplies={allReplies}
                    access={access}
                    people={people}
                    onAdd={onAdd}
                    onSave={onSave}
                    onDelete={onDelete}
                />
            ))}
        </div>
    );
}

// One discussion or reply: author, role, time, Actions, and the text (or an editor while editing)
function Message({
    entry,
    access,
    people,
    itemName,
    onSave,
    onDelete,
}: {
    entry: Entry;
    access: CourseAccess;
    people: Person[];
    itemName: string;
    onSave: (content: string) => Promise<boolean>;
    onDelete: () => void;
}) {
    const { currentUser } = useAccountContext();
    const [editing, setEditing] = useState(false);

    return (
        <div className="wd-pazza-message">
            <div className="wd-pazza-message-header">
                <span className="wd-pazza-message-author">{userName(entry.author, currentUser, people)}</span>
                <RoleTag role={userRole(entry.author, currentUser, people)} />
                <TimeStamp iso={entry.createdAt} />
                {canModify(entry.author, currentUser, access) && !editing && (
                    <span className="wd-pazza-message-actions">
                        <ActionsMenu itemName={itemName} onEdit={() => setEditing(true)} onDelete={onDelete} />
                    </span>
                )}
            </div>
            {editing ? (
                <TextComposer
                    label={`Edit ${itemName}`}
                    hideLabel
                    placeholder="Edit your message here..."
                    minHeight={56}
                    initialValue={entry.content}
                    submitLabel="Save"
                    onSubmit={async (content) => {
                        const saved = await onSave(content);
                        if (saved) setEditing(false);
                        return saved;
                    }}
                    onCancel={() => setEditing(false)}
                />
            ) : (
                <RichText html={entry.content} className="wd-pazza-message-text" />
            )}
        </div>
    );
}
