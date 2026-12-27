export function countdown(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

export function asciiTime(value) {
  // Each octal digit describes one three-pixel row, top to bottom.
  const glyphs = [
    "75557",
    "26227",
    "71747",
    "71717",
    "55711",
    "74717",
    "74757",
    "71222",
    "75757",
    "75717",
  ];
  return Array.from({ length: 5 }, (_, row) =>
    [...value]
      .map((char) => {
        if (char === ":") return row % 2 ? "#" : " ";
        return Number(glyphs[char][row])
          .toString(2)
          .padStart(3, "0")
          .replaceAll("0", " ")
          .replaceAll("1", "#");
      })
      .join(" "),
  ).join("\n");
}
