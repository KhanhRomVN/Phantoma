export const PRESETS = [
  { id: "scan-bw", n: "B&W scan · levels 13 / 1.3", cfg: { grayscale: true, black: 13, gamma: 1.3, white: 245, mode: "height", height: 2200, width: 1600, upscale: "none", denoise: 1 } },
  { id: "digital-color", n: "Digital color raw · 1600 w", cfg: { grayscale: false, black: 0, gamma: 1, white: 255, mode: "width", height: 2200, width: 1600, upscale: "none", denoise: 0 } },
  { id: "lowres-up", n: "Low-res raw · upscale to 2200 h", cfg: { grayscale: true, black: 15, gamma: 1.25, white: 242, mode: "height", height: 2200, width: 1600, upscale: "realesrgan-anime", denoise: 2 } },
  { id: "webtoon", n: "Webtoon strip · 800 w", cfg: { grayscale: false, black: 0, gamma: 1, white: 255, mode: "width", height: 0, width: 800, upscale: "none", denoise: 0 } },
];

export const FONTS = ["Comic Neue", "Bangers", "Patrick Hand", "Bricolage Grotesque", "Georgia", "Arial"];

export const FONT_NOTE = { "Comic Neue": "Dialogue", Bangers: "SFX", "Patrick Hand": "Thought", "Bricolage Grotesque": "Narration" };

export const OCR_ENGINES = { ja: ["manga-ocr (local)", "PaddleOCR ja", "Google Vision"], ko: ["PaddleOCR ko", "Naver Clova", "Google Vision"], zh: ["PaddleOCR ch", "Google Vision"], en: ["Tesseract 5", "Google Vision"] };

export const EXPORTS = [
  ["png", "PNG", "Lossless pages"], ["jpg", "JPG", "Quality 90–95"], ["webp", "WebP", "Smaller, web-friendly"],
  ["psd", "PSD", "Layered: art · clean · text"], ["pdf", "PDF", "Single document"], ["cbz", "CBZ", "Comic archive"],
  ["zip", "ZIP", "Plain archive"], ["epub", "EPUB", "Fixed-layout reader"],
];
