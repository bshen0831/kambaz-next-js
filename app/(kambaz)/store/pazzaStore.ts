"use client";

import axios from "axios";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import * as client from "../courses/[cid]/pazza/client";
import * as usersClient from "../users/client";
import type { Person } from "../users/client";

export type Role = "STUDENT" | "INSTRUCTOR";
export type PostType = "QUESTION" | "NOTE";
export type Visibility = "CLASS" | "INDIVIDUAL";

// Special value in Post.visibleTo: every instructor of the course can see the post
export const INSTRUCTORS_AUDIENCE = "INSTRUCTORS";

// Answers, follow-up discussions and replies all share these fields.
// author is a user _id; createdAt is an ISO date string; content is HTML from the rich text editor.
export type Entry = {
  _id: string;
  author: string;
  createdAt: string;
  content: string;
};

export type Answer = Entry;
// Replies are one flat list per discussion. parent is the _id of the reply being answered,
// or null / missing for a reply to the discussion itself.
export type Reply = Entry & { parent?: string | null };

export type Discussion = Entry & {
  resolved: boolean;
  replies: Reply[];
};

export type Post = {
  _id: string;
  course: string;
  type: PostType;
  summary: string;
  details: string; // HTML from the rich text editor
  folders: string[]; // folder _ids
  author: string; // user _id
  visibility: Visibility;
  visibleTo: string[]; // user _ids and/or INSTRUCTORS_AUDIENCE, used when visibility is INDIVIDUAL
  createdAt: string;
  views: number;
  viewedBy: string[]; // user _ids that ever opened the post (views counts each user once)
  readBy: string[]; // user _ids that have seen the latest activity (unread = not in this list)
  studentAnswers: Answer[];
  instructorAnswers: Answer[];
  discussions: Discussion[];
};

export type Folder = {
  _id: string;
  course: string;
  name: string;
  order: number; // display order within the course
};

export type NewPost = Pick<
  Post,
  "course" | "type" | "summary" | "details" | "folders" | "author" | "visibility" | "visibleTo"
>;
export type PostChanges = Partial<Pick<Post, "type" | "summary" | "details" | "folders">>;

// All Pazza data lives on the server (MongoDB). The store keeps a copy of the courses that
// have been opened. Every change is sent to the server first, and the store is updated
// with what the server sends back.
//
// Actions that change data return true when the server accepted the change. On failure
// they leave the store as it was and set `error`, which the Pazza layout shows.
type PazzaStore = {
  posts: Post[];
  folders: Folder[];
  people: Record<string, Person[]>; // course _id -> people enrolled in it (names, roles, Post To)
  loaded: Record<string, boolean>; // course _id -> its posts, folders and people have loaded
  error: string | null;
  selectedFolder: Record<string, string | null>; // course _id -> folder _id used to filter the post list
  search: Record<string, string>; // course _id -> text typed in Search Posts (not saved)
  lopsCollapsed: boolean; // the List of Posts Sidebar is hidden

  loadCourse: (course: string) => Promise<void>;
  clearError: () => void;

  addPost: (post: NewPost) => Promise<Post | undefined>;
  updatePost: (postId: string, changes: PostChanges) => Promise<boolean>;
  deletePost: (postId: string) => Promise<boolean>;
  markViewed: (postId: string, userId: string) => Promise<void>;

  addAnswer: (postId: string, kind: Role, author: string, content: string) => Promise<boolean>;
  updateAnswer: (postId: string, kind: Role, answerId: string, content: string) => Promise<boolean>;
  deleteAnswer: (postId: string, kind: Role, answerId: string) => Promise<boolean>;

  addDiscussion: (postId: string, author: string, content: string) => Promise<boolean>;
  updateDiscussion: (
    postId: string,
    discussionId: string,
    changes: Partial<Pick<Discussion, "content" | "resolved">>,
  ) => Promise<boolean>;
  deleteDiscussion: (postId: string, discussionId: string) => Promise<boolean>;

  addReply: (
    postId: string,
    discussionId: string,
    author: string,
    content: string,
    parent?: string | null,
  ) => Promise<boolean>;
  updateReply: (postId: string, discussionId: string, replyId: string, content: string) => Promise<boolean>;
  deleteReply: (postId: string, discussionId: string, replyId: string) => Promise<boolean>;

  addFolder: (course: string, name: string) => Promise<boolean>;
  renameFolder: (folderId: string, name: string) => Promise<boolean>;
  moveFolder: (folderId: string, direction: -1 | 1) => Promise<boolean>;
  deleteFolders: (folderIds: string[]) => Promise<boolean>;
  selectFolder: (course: string, folderId: string | null) => void;
  setSearch: (course: string, text: string) => void;
  setLopsCollapsed: (collapsed: boolean) => void;
};

function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as { message?: string } | undefined)?.message;
    if (message) return message;
    if (!error.response) return "Can't reach the server. Is it running?";
    return `The server returned an error (${error.response.status}).`;
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

// Replaces one post with the server's copy (or adds it, newest first)
function putPost(posts: Post[], post: Post) {
  return posts.some((p) => p._id === post._id)
    ? posts.map((p) => (p._id === post._id ? post : p))
    : [post, ...posts];
}

// Replaces every folder of one course with the server's list
function putCourseFolders(folders: Folder[], course: string, courseFolders: Folder[]) {
  return [...folders.filter((f) => f.course !== course), ...courseFolders];
}

// The folder filter and the hidden / shown sidebar are saved in this browser's localStorage, so
// they survive a reload or signing out and back in. Everything else comes from the server.
// skipHydration: the Pazza layout loads the saved values once it runs in the browser, so the
// server-rendered HTML and the first browser render match.
export const usePazzaStore = create<PazzaStore>()(persist((set, get) => {
  // Runs a server call. On failure: keeps the store as it was, shows the error, returns undefined.
  async function attempt<T>(call: () => Promise<T>): Promise<T | undefined> {
    try {
      return await call();
    } catch (error) {
      set({ error: errorMessage(error) });
      return undefined;
    }
  }

  // Sends a change to one post and stores the updated post the server returns
  async function savePost(call: () => Promise<Post>) {
    const post = await attempt(call);
    if (!post) return false;
    set((state) => ({ posts: putPost(state.posts, post) }));
    return true;
  }

  return {
    posts: [],
    folders: [],
    people: {},
    loaded: {},
    error: null,
    selectedFolder: {},
    search: {},
    lopsCollapsed: false,

    // ---------- loading ----------
    loadCourse: async (course) => {
      const result = await attempt(() =>
        Promise.all([
          client.findPostsForCourse(course),
          client.findFoldersForCourse(course),
          usersClient.findUsersForCourse(course),
        ]),
      );
      if (!result) return;
      const [posts, folders, people] = result;
      set((state) => {
        // a saved folder filter whose folder was deleted (maybe by someone else) is cleared
        const selected = state.selectedFolder[course];
        const stale = !!selected && !folders.some((folder) => folder._id === selected);
        return {
          posts: [...state.posts.filter((p) => p.course !== course), ...posts],
          folders: putCourseFolders(state.folders, course, folders),
          people: { ...state.people, [course]: people },
          loaded: { ...state.loaded, [course]: true },
          ...(stale && { selectedFolder: { ...state.selectedFolder, [course]: null } }),
        };
      });
    },
    clearError: () => set({ error: null }),

    // ---------- posts ----------
    addPost: async (post) => {
      const created = await attempt(() => client.createPost(post));
      if (created) set((state) => ({ posts: putPost(state.posts, created) }));
      return created;
    },
    updatePost: (postId, changes) => savePost(() => client.updatePost(postId, changes)),
    deletePost: async (postId) => {
      const deleted = await attempt(() => client.deletePost(postId).then(() => true));
      if (deleted) set((state) => ({ posts: state.posts.filter((post) => post._id !== postId) }));
      return !!deleted;
    },
    // Opening a post marks it read; the first visit by a user also counts a view.
    // Only asks the server when something would change.
    markViewed: async (postId, userId) => {
      const post = get().posts.find((p) => p._id === postId);
      if (!post || (post.viewedBy.includes(userId) && post.readBy.includes(userId))) return;
      await savePost(() => client.markViewed(postId, userId));
    },

    // ---------- answers ----------
    addAnswer: (postId, kind, author, content) =>
      savePost(() => client.addAnswer(postId, kind, author, content)),
    updateAnswer: (postId, kind, answerId, content) =>
      savePost(() => client.updateAnswer(postId, kind, answerId, content)),
    deleteAnswer: (postId, kind, answerId) =>
      savePost(() => client.deleteAnswer(postId, kind, answerId)),

    // ---------- follow-up discussions ----------
    addDiscussion: (postId, author, content) =>
      savePost(() => client.addDiscussion(postId, author, content)),
    updateDiscussion: (postId, discussionId, changes) =>
      savePost(() => client.updateDiscussion(postId, discussionId, changes)),
    deleteDiscussion: (postId, discussionId) =>
      savePost(() => client.deleteDiscussion(postId, discussionId)),

    // ---------- replies ----------
    addReply: (postId, discussionId, author, content, parent = null) =>
      savePost(() => client.addReply(postId, discussionId, author, content, parent)),
    updateReply: (postId, discussionId, replyId, content) =>
      savePost(() => client.updateReply(postId, discussionId, replyId, content)),
    deleteReply: (postId, discussionId, replyId) =>
      savePost(() => client.deleteReply(postId, discussionId, replyId)),

    // ---------- folders ----------
    addFolder: async (course, name) => {
      const folder = await attempt(() => client.createFolder(course, name));
      if (!folder) return false;
      set((state) => ({ folders: [...state.folders, folder] }));
      return true;
    },
    renameFolder: async (folderId, name) => {
      const folder = await attempt(() => client.renameFolder(folderId, name));
      if (!folder) return false;
      set((state) => ({ folders: state.folders.map((f) => (f._id === folderId ? folder : f)) }));
      return true;
    },
    // Swaps a folder with its neighbour in the same course; the server returns the new order
    moveFolder: async (folderId, direction) => {
      const folder = get().folders.find((f) => f._id === folderId);
      if (!folder) return false;
      const folders = await attempt(() => client.moveFolder(folderId, direction));
      if (!folders) return false;
      set((state) => ({ folders: putCourseFolders(state.folders, folder.course, folders) }));
      return true;
    },
    // The server also removes the folders from every post; mirror that here, and clear the
    // active filter if it was one of them. If a delete fails, reload the course to stay in sync.
    deleteFolders: async (folderIds) => {
      const deleted = await attempt(() =>
        Promise.all(folderIds.map((id) => client.deleteFolder(id))).then(() => true),
      );
      if (!deleted) {
        const course = get().folders.find((f) => folderIds.includes(f._id))?.course;
        if (course) await get().loadCourse(course);
        return false;
      }
      set((state) => ({
        folders: state.folders.filter((f) => !folderIds.includes(f._id)),
        posts: state.posts.map((post) =>
          post.folders.some((id) => folderIds.includes(id))
            ? { ...post, folders: post.folders.filter((id) => !folderIds.includes(id)) }
            : post,
        ),
        selectedFolder: Object.fromEntries(
          Object.entries(state.selectedFolder).map(([course, id]) => [
            course,
            id && folderIds.includes(id) ? null : id,
          ]),
        ),
      }));
      return true;
    },
    selectFolder: (course, folderId) =>
      set((state) => ({ selectedFolder: { ...state.selectedFolder, [course]: folderId } })),
    setSearch: (course, text) => set((state) => ({ search: { ...state.search, [course]: text } })),
    setLopsCollapsed: (collapsed) => set({ lopsCollapsed: collapsed }),
  };
}, {
  name: "pazza-ui",
  storage: createJSONStorage(() => localStorage),
  partialize: (state) => ({ selectedFolder: state.selectedFolder, lopsCollapsed: state.lopsCollapsed }),
  skipHydration: true,
}));
