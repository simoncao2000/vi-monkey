import { courses } from "./index.ts";
import type { Lesson } from "./types.ts";

export const examId = (course: keyof typeof courses, section: string) =>
  `${course}-${section.toLowerCase().replaceAll(" ", "-")}`;

export const chapters = Object.entries(courses).flatMap(([name, lessons]) => {
  const course = name as keyof typeof courses;
  return [...Map.groupBy(lessons, (lesson) => lesson.section)].map(([section, own]) => ({
    id: examId(course, section),
    section,
    course,
    after: lessons[lessons.indexOf(own.at(-1)!) + 1],
  }));
});

export const nextFrom = (lesson: Lesson, after?: Lesson) =>
  after && after.section === lesson.section
    ? { href: `/lesson/${after.id}/`, title: after.title.toLowerCase() }
    : { href: `/exam/${examId(lesson.course ?? "vim", lesson.section)}/`, title: "chapter exam" };
