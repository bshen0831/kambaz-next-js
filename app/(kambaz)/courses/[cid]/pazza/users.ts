import { useAccountContext, type User } from "../../../account/AccountContext";
import { useEnrollmentsStore, type Enrollment } from "../../../store/enrollmentsStore";
import { usePazzaStore, type Post, type Role } from "../../../store/pazzaStore";
import type { Person } from "../../../users/client";

export const INSTRUCTOR_ROLES = ["FACULTY", "TA", "ADMIN"];

export function isInstructor(user: { role: string } | null | undefined) {
    return !!user && INSTRUCTOR_ROLES.includes(user.role);
}

// What the signed-in user may do in one course.
// member:     enrolled in the course (admins count as members of every course). Only members can
//             post, answer, start discussions and reply.
// instructor: a member with an instructor role (FACULTY, TA, ADMIN). Instructors write instructor
//             answers, manage folders, see every private post, and edit / delete anything.
export type CourseAccess = { member: boolean; instructor: boolean };

export function courseAccess(user: User | null, course: string, enrollments: Enrollment[]): CourseAccess {
    if (!user) return { member: false, instructor: false };
    const member =
        user.role === "ADMIN" ||
        enrollments.some((enrollment) => enrollment.user === user._id && enrollment.course === course);
    return { member, instructor: member && isInstructor(user) };
}

export function useCourseAccess(course: string): CourseAccess {
    const { currentUser } = useAccountContext();
    const enrollments = useEnrollmentsStore((state) => state.enrollments);
    return courseAccess(currentUser, course, enrollments);
}

// Same array every time, so a course that hasn't loaded yet doesn't re-render forever
const NO_PEOPLE: Person[] = [];

// The people enrolled in a course, loaded from the server by the Pazza layout
export function usePeople(course: string): Person[] {
    return usePazzaStore((state) => state.people[course] ?? NO_PEOPLE);
}

// Looks a user up among the course's people; the signed-in user is checked first, so admins
// (who don't need to be enrolled) still see their own name. Anyone else who isn't enrolled
// in the course shows as "Unknown user".
export function findUser(userId: string, currentUser: User | null, people: Person[]) {
    if (currentUser && currentUser._id === userId) return currentUser;
    return people.find((user) => user._id === userId);
}

export function displayName(user: Pick<User, "firstName" | "lastName" | "username"> | null | undefined) {
    if (!user) return "Unknown user";
    return `${user.firstName} ${user.lastName}`.trim() || user.username;
}

export function userName(userId: string, currentUser: User | null, people: Person[]) {
    return displayName(findUser(userId, currentUser, people));
}

export function userRole(userId: string, currentUser: User | null, people: Person[]): Role {
    return isInstructor(findUser(userId, currentUser, people)) ? "INSTRUCTOR" : "STUDENT";
}

// Posts to the entire class are public. A private post is visible to its author, to the people
// picked in "Post To", and always to the course's instructors (as on Piazza).
export function canSeePost(post: Post, user: User | null, access: CourseAccess) {
    if (post.visibility === "CLASS") return true;
    if (!user) return false;
    return access.instructor || post.author === user._id || post.visibleTo.includes(user._id);
}

// Members can edit / delete their own content; the course's instructors can edit / delete anything
export function canModify(authorId: string, user: User | null, access: CourseAccess) {
    return !!user && (access.instructor || (access.member && user._id === authorId));
}
