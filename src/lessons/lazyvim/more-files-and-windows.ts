import { command } from "../commands.ts";
import { lazyvimChapter } from "./kit.ts";

export const moreFilesAndWindows = lazyvimChapter("More files and windows", [
  {
    id: "buffers-more",
    title: "Tidy your files",
    keys: "space b",
    intro:
      "After a while, you have many files open. These commands help you to close the ones you don't need. They all start with `space` `b`.\n\nFor example, press `space` `b` `p` to pin a file you want to keep. Then press `space` `b` `P` to close all the files that are not pinned.",
    table: [
      ["space b p", "pin or unpin this file"],
      ["space b P", "close all the files that are not pinned"],
      ["space b l", "close the files to the left"],
      ["space b r", "close the files to the right"],
      ["space b i", "close the files that no window shows"],
      ["space b j", "choose a file by the letter on its tab"],
      ["space b D", "close this file and its window"],
      ["] B [ B", "move this tab right, left"],
    ],
    families: [
      command(" bp", "Pin this file"),
      command(" bP", "Close every file that is not pinned"),
      command(" bl", "Close the files to the left of this one"),
      command(" br", "Close the files to the right of this one"),
      command(" bi", "Close the files that no window shows"),
      command(" bj", "Choose a file by the letter on its tab"),
      command(" bD", "Close this file and its window too"),
      command("]B", "Move this file's tab one place to the right"),
      command("[B", "Move this file's tab one place to the left"),
    ],
  },
  {
    id: "tabs",
    title: "Tab pages and zoom",
    keys: "space tab",
    intro:
      "A tab page is a screen with its own windows. You can have several tab pages, for example one for each task, and switch between them. It is not the same as a file tab at the top, because one tab page can show many files.\n\nAll these commands start with `space` and then `tab`.",
    table: [
      ["space tab tab", "open a new tab page"],
      ["space tab d", "close this tab page"],
      ["space tab ]", "go to the next tab page"],
      ["space tab [", "go to the previous tab page"],
      ["space tab f", "go to the first tab page"],
      ["space tab l", "go to the last tab page"],
      ["space tab o", "close the other tab pages"],
      ["space w m", "make this window full size, or normal again"],
    ],
    families: [
      command(" <Tab><Tab>", "Open a new tab page"),
      command(" <Tab>d", "Close this tab page"),
      command(" <Tab>]", "Go to the next tab page"),
      command(" <Tab>[", "Go to the previous tab page"),
      command(" <Tab>f", "Go to the first tab page"),
      command(" <Tab>l", "Go to the last tab page"),
      command(" <Tab>o", "Close every other tab page"),
      command(" wm", "Make this window fill the screen"),
    ],
  },
  {
    id: "sessions",
    title: "Sessions and notes",
    keys: "space q",
    intro:
      "When you quit, LazyVim saves the list of files you had open. This is called a session. Each folder has its own session, and you can open it again later.\n\nA scratch buffer is a place for quick notes. LazyVim saves the text for you, so you don't have to give the file a name.",
    table: [
      ["space q l", "open the last session, from any folder"],
      ["space q S", "choose a session"],
      ["space q d", "don't save this session"],
      ["space .", "open the scratch buffer"],
      ["space S", "choose a scratch buffer"],
    ],
    families: [
      command(" ql", "Open the last session, from any folder"),
      command(" qS", "Choose a session"),
      command(" qd", "Quit later without saving this session"),
      command(" .", "Open the scratch buffer"),
      command(" S", "Choose a scratch buffer"),
    ],
  },
]);
