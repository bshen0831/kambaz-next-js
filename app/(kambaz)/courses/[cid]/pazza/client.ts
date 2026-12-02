import axios from "axios";
import type {
    Discussion,
    Folder,
    NewPost,
    Post,
    PostChanges,
    Role,
} from "../../../store/pazzaStore";

const axiosWithCredentials = axios.create({ withCredentials: true });
const HTTP_SERVER = process.env.NEXT_PUBLIC_HTTP_SERVER;
const COURSES_API = `${HTTP_SERVER}/api/courses`;
const POSTS_API = `${HTTP_SERVER}/api/posts`;
const FOLDERS_API = `${HTTP_SERVER}/api/folders`;

// Every call that changes a post returns the whole updated post from the server.

// ---------- posts ----------
export const findPostsForCourse = async (courseId: string): Promise<Post[]> => {
    const { data } = await axiosWithCredentials.get(`${COURSES_API}/${courseId}/posts`);
    return data;
};
export const createPost = async (post: NewPost): Promise<Post> => {
    const { data } = await axiosWithCredentials.post(`${COURSES_API}/${post.course}/posts`, post);
    return data;
};
export const updatePost = async (postId: string, changes: PostChanges): Promise<Post> => {
    const { data } = await axiosWithCredentials.put(`${POSTS_API}/${postId}`, changes);
    return data;
};
export const deletePost = async (postId: string): Promise<void> => {
    await axiosWithCredentials.delete(`${POSTS_API}/${postId}`);
};
export const markViewed = async (postId: string, userId: string): Promise<Post> => {
    const { data } = await axiosWithCredentials.post(`${POSTS_API}/${postId}/view`, { userId });
    return data;
};

// ---------- answers ----------
export const addAnswer = async (
    postId: string,
    kind: Role,
    author: string,
    content: string,
): Promise<Post> => {
    const { data } = await axiosWithCredentials.post(`${POSTS_API}/${postId}/answers/${kind}`, {
        author,
        content,
    });
    return data;
};
export const updateAnswer = async (
    postId: string,
    kind: Role,
    answerId: string,
    content: string,
): Promise<Post> => {
    const { data } = await axiosWithCredentials.put(
        `${POSTS_API}/${postId}/answers/${kind}/${answerId}`,
        { content },
    );
    return data;
};
export const deleteAnswer = async (postId: string, kind: Role, answerId: string): Promise<Post> => {
    const { data } = await axiosWithCredentials.delete(
        `${POSTS_API}/${postId}/answers/${kind}/${answerId}`,
    );
    return data;
};

// ---------- follow-up discussions ----------
export const addDiscussion = async (postId: string, author: string, content: string): Promise<Post> => {
    const { data } = await axiosWithCredentials.post(`${POSTS_API}/${postId}/discussions`, {
        author,
        content,
    });
    return data;
};
export const updateDiscussion = async (
    postId: string,
    discussionId: string,
    changes: Partial<Pick<Discussion, "content" | "resolved">>,
): Promise<Post> => {
    const { data } = await axiosWithCredentials.put(
        `${POSTS_API}/${postId}/discussions/${discussionId}`,
        changes,
    );
    return data;
};
export const deleteDiscussion = async (postId: string, discussionId: string): Promise<Post> => {
    const { data } = await axiosWithCredentials.delete(
        `${POSTS_API}/${postId}/discussions/${discussionId}`,
    );
    return data;
};

// ---------- replies ----------
export const addReply = async (
    postId: string,
    discussionId: string,
    author: string,
    content: string,
    parent: string | null = null, // the reply being answered; null = reply to the discussion
): Promise<Post> => {
    const { data } = await axiosWithCredentials.post(
        `${POSTS_API}/${postId}/discussions/${discussionId}/replies`,
        { author, content, parent },
    );
    return data;
};
export const updateReply = async (
    postId: string,
    discussionId: string,
    replyId: string,
    content: string,
): Promise<Post> => {
    const { data } = await axiosWithCredentials.put(
        `${POSTS_API}/${postId}/discussions/${discussionId}/replies/${replyId}`,
        { content },
    );
    return data;
};
export const deleteReply = async (
    postId: string,
    discussionId: string,
    replyId: string,
): Promise<Post> => {
    const { data } = await axiosWithCredentials.delete(
        `${POSTS_API}/${postId}/discussions/${discussionId}/replies/${replyId}`,
    );
    return data;
};

// ---------- folders ----------
export const findFoldersForCourse = async (courseId: string): Promise<Folder[]> => {
    const { data } = await axiosWithCredentials.get(`${COURSES_API}/${courseId}/folders`);
    return data;
};
export const createFolder = async (courseId: string, name: string): Promise<Folder> => {
    const { data } = await axiosWithCredentials.post(`${COURSES_API}/${courseId}/folders`, { name });
    return data;
};
export const renameFolder = async (folderId: string, name: string): Promise<Folder> => {
    const { data } = await axiosWithCredentials.put(`${FOLDERS_API}/${folderId}`, { name });
    return data;
};
// Returns the course's folders in their new order
export const moveFolder = async (folderId: string, direction: -1 | 1): Promise<Folder[]> => {
    const { data } = await axiosWithCredentials.put(`${FOLDERS_API}/${folderId}/move`, { direction });
    return data;
};
// The server also removes the folder from every post that used it
export const deleteFolder = async (folderId: string): Promise<void> => {
    await axiosWithCredentials.delete(`${FOLDERS_API}/${folderId}`);
};
