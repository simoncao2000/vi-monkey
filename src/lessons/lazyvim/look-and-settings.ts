import { command, commandOn } from "../commands.ts";
import { lazyvimChapter } from "./kit.ts";

export const lookAndSettings = lazyvimChapter("Look and settings", [
  {
    id: "toggle-lines",
    title: "Lines on and off",
    keys: "space u",
    intro:
      "Commands that start with `space` `u` turn settings on and off. The next key says which setting. For example, `space` `u` `l` hides the line numbers. Press the same keys again to show them.\n\n`space` `u` `w` turns on wrapping. Long lines then continue on the next row, so you don't have to scroll to the right.",
    table: [
      ["space u l", "turn line numbers on or off"],
      ["space u L", "turn relative line numbers on or off"],
      ["space u w", "wrap long lines, or not"],
      ["space u s", "turn the spell check on or off"],
      ["space u g", "show or hide the indent guides"],
      ["space u c", "show or hide markup, for example in Markdown"],
      ["space u A", "show or hide the file tabs at the top"],
      ["space u b", "switch between a dark and a light background"],
    ],
    families: [
      command(" ul", "Turn the line numbers off"),
      command(" uL", "Turn relative line numbers off"),
      command(" uw", "Wrap long lines"),
      command(" us", "Turn the spell check on"),
      command(" ug", "Hide the indent guides"),
      command(" uc", "Show the markup that Markdown files hide"),
      command(" uA", "Hide the file tabs at the top"),
      command(" ub", "Switch to a light background"),
    ],
  },
  {
    id: "toggle-code",
    title: "Code help on and off",
    keys: "space u f",
    intro:
      "LazyVim does some things for you while you write code. For example, it formats the file when you save it. If you don't want that, turn it off with `space` `u` `f`. With a capital `F`, you only turn it off for this file.\n\nInlay hints are small notes in the code, such as the type of a variable. They are not a part of the file. Use `space` `u` `h` to show or hide them.",
    table: [
      ["space u f", "turn format on save on or off"],
      ["space u F", "turn format on save on or off for this file"],
      ["space u d", "show or hide problems"],
      ["space u h", "show or hide inlay hints"],
      ["space u T", "turn syntax colors on or off"],
      ["space u G", "show or hide the git signs"],
      ["space u p", "add closing brackets for you, or not"],
    ],
    families: [
      command(" uf", "Stop formatting files when you save"),
      command(" uF", "Stop formatting this file when you save"),
      command(" ud", "Hide the errors and warnings"),
      command(" uh", "Hide the inlay hints"),
      command(" uT", "Turn the syntax colors off"),
      command(" uG", "Hide the git signs next to the line numbers"),
      command(" up", "Stop adding closing brackets for you"),
    ],
  },
  {
    id: "toggle-focus",
    title: "Focus and motion",
    keys: "space u z",
    intro:
      "Zen mode hides everything except your code. Press `space` `u` `z` to turn it on, and press the same keys again to turn it off.\n\nThe other commands change how the screen looks and moves. For example, `space` `u` `C` lets you try other color schemes.",
    table: [
      ["space u z", "turn zen mode on or off"],
      ["space u D", "dim the code around this block, or not"],
      ["space u a", "turn animations on or off"],
      ["space u S", "turn smooth scrolling on or off"],
      ["space u C", "try other color schemes"],
      ["space u r", "redraw the screen, and clear the search marks"],
    ],
    families: [
      command(" uz", "Turn zen mode on"),
      command(" uD", "Dim everything but the code around the cursor"),
      command(" ua", "Turn the animations off"),
      command(" uS", "Turn smooth scrolling off"),
      command(" uC", "Try another color scheme"),
      command(" ur", "Redraw the screen and clear the search marks"),
    ],
  },
  {
    id: "messages",
    title: "Messages",
    keys: "space n",
    intro:
      "Neovim shows messages in small boxes that go away after a few seconds. If you missed one, press `space` `n` to see the old ones.\n\nCommands that start with `space` `s` `n` show more messages. They come from a plugin called noice.",
    table: [
      ["space n", "show the old notifications"],
      ["space u n", "close the notifications on the screen"],
      ["space s n l", "show the last message"],
      ["space s n h", "show the message history"],
      ["space s n a", "show all the messages"],
      ["space s n t", "search the messages"],
      ["space s n d", "close all the messages"],
    ],
    families: [
      command(" n", "Show the old notifications"),
      command(" un", "Clear the notifications on screen"),
      command(" snl", "Show the last message again"),
      command(" snh", "Open the message history from noice"),
      command(" sna", "Show all messages from noice"),
      command(" snt", "Search the messages from noice"),
      command(" snd", "Clear all messages from noice"),
    ],
  },
  {
    id: "plugins",
    title: "Plugins and links",
    keys: "space l",
    intro:
      "LazyVim is made of many plugins. Press `space` `l` to see them all. In that window, you can install, update and remove plugins.\n\nThe other commands here give you more information. For example, `gx` opens the link under the cursor in your browser.",
    table: [
      ["space l", "open the list of plugins"],
      ["space L", "show what is new in LazyVim"],
      ["space s p", "search the settings of your plugins"],
      ["g x", "open the link under the cursor"],
      ["space K", "look up the word under the cursor"],
    ],
    families: [
      command(" l", "Open the list of plugins"),
      command(" L", "See what is new in LazyVim"),
      command(" sp", "Search the settings of your plugins"),
      command("gx", "Open the link under the cursor in your browser"),
      commandOn("open")(" K", 'Look up "NAME" with the help program for this file type'),
    ],
  },
  {
    id: "inspect",
    title: "Look under the hood",
    keys: "space u i",
    intro:
      "You need these commands when you change LazyVim itself. For example, `space` `u` `i` shows which colors the text under the cursor uses, so you know what to change in your color scheme.\n\nIf Neovim is slow, use the profiler. It measures how long each part takes. Press `space` `d` `p` `p` to start it, and press the same keys again to stop it.",
    table: [
      ["space u i", "show the colors of the text under the cursor"],
      ["space u I", "show the syntax tree of the file"],
      ["space d p p", "start or stop the profiler"],
      ["space d p h", "show the profiler results in the code"],
      ["space d p s", "open the notes of the profiler"],
    ],
    families: [
      command(" ui", "Show the colors of the text under the cursor"),
      command(" uI", "Open the syntax tree of this file"),
      command(" dpp", "Start the profiler"),
      command(" dph", "Show the profiler's results next to the code"),
      command(" dps", "Open the profiler's scratch buffer"),
    ],
  },
]);
