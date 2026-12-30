import { command } from "../commands.ts";
import { lazyvimChapter } from "./kit.ts";

const GITSIGNS = "https://github.com/lewis6991/gitsigns.nvim";

export const moreGit = lazyvimChapter("More git", [
  {
    id: "hunks-more",
    title: "Whole files and diffs",
    keys: "space g h",
    source: GITSIGNS,
    intro:
      "You have used `space` `g` `h` to work on one hunk. With a capital letter, some of these commands work on the whole file. For example, `space` `g` `h` `s` stages the hunk, and `space` `g` `h` `S` stages the file.\n\nA diff shows two versions of a file next to each other, so you can see what changed.",
    table: [
      ["space g h S", "stage the whole file"],
      ["space g h R", "undo all the changes in the file"],
      ["space g h u", "undo the last stage"],
      ["space g h d", "show a diff with the staged version"],
      ["space g h D", "show a diff with the commit before the last one"],
      ["space g h b", "show who changed this line, with details"],
      ["space g h B", "show who changed each line of the file"],
      ["] H [ H", "go to the last, first hunk"],
    ],
    families: [
      command(" ghS", "Stage every change in this file"),
      command(" ghR", "Undo all the changes in this file"),
      command(" ghu", "Undo the last stage"),
      command(" ghd", "Compare this file with the staged version"),
      command(" ghD", "Compare this file with the commit before the last one"),
      command(" ghb", "Show the full commit behind this line in a popup"),
      command(" ghB", "Show who changed each line of this file"),
      command("]H", "Go to the last hunk in this file"),
      command("[H", "Go to the first hunk in this file"),
    ],
  },
  {
    id: "git-tools",
    title: "History and lazygit",
    keys: "space g g",
    intro:
      "Lazygit is an app that lets you use git without typing git commands. Press `space` `g` `g` to open it inside Neovim. You have to install it first.\n\nThe other commands show the history of your project. For example, `space` `g` `l` lists all the commits, and `space` `g` `f` only lists the commits that changed this file.",
    table: [
      ["space g g", "open lazygit"],
      ["space g G", "open lazygit for the current folder"],
      ["space g l", "list the commits"],
      ["space g L", "list the commits, from the current folder"],
      ["space g f", "list the commits that changed this file"],
      ["space g d", "search your changes"],
      ["space g D", "search your changes since origin"],
      ["space g S", "list your stashes"],
    ],
    families: [
      command(" gg", "Open lazygit"),
      command(" gG", "Open lazygit for the current folder"),
      command(" gl", "Look through the commits"),
      command(" gL", "Look through the commits of the current folder"),
      command(" gf", "See the history of this file"),
      command(" gd", "Search your changes"),
      command(" gD", "Search your changes since origin"),
      command(" gS", "Look through your stashes"),
    ],
  },
  {
    id: "github",
    title: "GitHub",
    keys: "space g p",
    intro:
      "You can read GitHub issues and pull requests inside Neovim. `space` `g` `i` lists the open issues, and `space` `g` `p` lists the open pull requests. Use a capital letter to list the closed ones too.\n\nFor these lists, you have to install GitHub's command line tool, gh.",
    table: [
      ["space g i", "list the open issues"],
      ["space g I", "list all the issues"],
      ["space g p", "list the open pull requests"],
      ["space g P", "list all the pull requests"],
      ["space g B", "open this line on the web"],
      ["space g Y", "copy a link to this line"],
    ],
    families: [
      command(" gi", "List the open issues on GitHub"),
      command(" gI", "List all issues on GitHub, closed ones too"),
      command(" gp", "List the open pull requests"),
      command(" gP", "List all pull requests, closed ones too"),
      command(" gB", "Open this line on GitHub in your browser"),
      command(" gY", "Copy a GitHub link to this line"),
    ],
  },
]);
