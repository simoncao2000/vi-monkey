import { command } from "../commands.ts";
import { lazyvimChapter } from "./kit.ts";

const PICKER = "https://github.com/folke/snacks.nvim/blob/main/docs/picker.md";

export const insideTheSearchWindow = lazyvimChapter("Inside the search window", [
  {
    id: "picker",
    title: "Open what you found",
    keys: "ctrl+v",
    source: PICKER,
    panel: "picker",
    intro:
      "Every search opens the same window. You type at the top, and the results are listed below. Press `enter` to open the selected result.\n\nYou can also open the result in another place. For example, `ctrl+v` opens it in a new window on the right, so the file you were in stays on the screen.",
    table: [
      ["enter", "open the result in this window"],
      ["ctrl+s", "open the result in a new window below"],
      ["ctrl+v", "open the result in a new window on the right"],
      ["ctrl+t", "open the result in a new tab page"],
      ["ctrl+q", "send all the results to the quickfix list"],
      ["alt+t", "send all the results to the Trouble list"],
      ["ctrl+a", "select all the results"],
      ["ctrl+c", "close the search window"],
    ],
    families: [
      command("<CR>", "Open this result"),
      command("<C-s>", "Open this result in a split below"),
      command("<C-v>", "Open this result in a split on the right"),
      command("<C-t>", "Open this result in a new tab page"),
      command("<C-q>", "Send the results to the quickfix list"),
      command("<A-t>", "Send the results to Trouble"),
      command("<C-a>", "Mark every result"),
      command("<C-c>", "Close the search window"),
    ],
  },
  {
    id: "picker-move",
    title: "Move through the results",
    keys: "ctrl+j",
    source: PICKER,
    panel: "picker",
    intro:
      "In the search window, the letters you type go into the search. That is why you can't use `j` and `k` alone to move through the results. Hold `ctrl` and press `j` to go down, or `k` to go up.\n\nNext to the results, you see a preview of the file. Use `ctrl+f` and `ctrl+b` to scroll it.",
    table: [
      ["ctrl+j", "go to the next result"],
      ["ctrl+k", "go to the previous result"],
      ["ctrl+d ctrl+u", "move down, up half a page"],
      ["ctrl+f ctrl+b", "scroll the preview down, up"],
      ["alt+s", "jump to a result you can see"],
      ["alt+w", "go to the next part of the search window"],
    ],
    families: [
      command("<C-j>", "Go to the next result"),
      command("<C-k>", "Go to the previous result"),
      command("<C-d>", "Go down half a page"),
      command("<C-u>", "Go up half a page"),
      command("<C-f>", "Scroll the preview down"),
      command("<C-b>", "Scroll the preview up"),
      command("<A-s>", "Jump to a result by its label"),
      command("<A-w>", "Go to the next pane, such as the preview"),
    ],
  },
  {
    id: "picker-filter",
    title: "Change the search",
    keys: "alt+h alt+i",
    source: PICKER,
    panel: "picker",
    intro:
      "You can change a search while its window is open. Hold `alt` and press a letter to turn an option on or off. For example, `alt+h` adds hidden files to the results. On a Mac, `alt` is the option key.\n\n`ctrl+g` is for text searches. Press it to stop searching and filter the results you already have. Press it again to go back to the search.",
    table: [
      ["alt+h", "show or hide hidden files"],
      ["alt+i", "show or hide files that git ignores"],
      ["alt+r", "turn regular expressions on or off"],
      ["alt+f", "follow links to other folders, or not"],
      ["alt+c", "search the project, or only the current folder"],
      ["ctrl+g", "search again, or filter the results"],
      ["alt+p", "show or hide the preview"],
      ["alt+m", "make the window fill the screen"],
    ],
    families: [
      command("<A-h>", "Search the hidden files too"),
      command("<A-i>", "Search the files that git ignores too"),
      command("<A-r>", "Turn regex on or off for this search"),
      command("<A-f>", "Follow symbolic links in this search"),
      command("<A-c>", "Switch this search between the project and the current folder"),
      command("<C-g>", "Stop searching and filter the results you have"),
      command("<A-p>", "Hide the preview"),
      command("<A-m>", "Make the search window fill the screen"),
    ],
  },
]);
