export const MOCK_DISK = [
  { path: "D:/Manga/Lanterns_of_the_Lower_Sky", scan: { chapters: 6, withRaw: 6, hasJson: true, warn: [] } },
  { path: "D:/Manga/Salt and Rail [KR]", scan: { chapters: 9, withRaw: 8, hasJson: false, warn: ["ch_007 has no raw folder (images sit directly in the chapter folder) — will be moved to 00_raw", "ch_004 mixes 3 image sizes (720, 800, 1200 px wide)"] } },
  { path: "D:/Manga/Stray_Clockwork_v2", scan: { chapters: 3, withRaw: 3, hasJson: false, warn: ["Pages 011–013 are missing in ch_002 (gap in numbering)"] } },
  { path: "E:/Scans/Mist Over Qingshan", scan: { chapters: 12, withRaw: 12, hasJson: false, warn: [] } },
];

export const MOCK_PARENTS = ["D:/Manga", "E:/Scans", "D:/Projects/Scanlation", "C:/Users/you/Documents/Manga"];

export const MOCK_RAW_FOLDERS = ["D:/Downloads/raws/ch_031_JP", "D:/Downloads/raws/Stray Clockwork - 012", "E:/Scans/incoming/new_chapter"];
