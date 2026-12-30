// ASSUMED: lưu trong Code/assets; vẽ lại bằng SVG từ ảnh mẫu để có nền trong suốt thật.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 110 1220 930" width="1220" height="930">
<path fill="#0e1433" d="M218 410Q210 362 262 354L868 283Q932 277 944 336L1052 828Q1062 890 1002 900L305 975Z"/>
<path fill="#0e1433" d="M352 1024Q440 950 620 930L600 950Q460 965 352 1024Z"/>
<path fill="#fbfbfd" d="M284 510Q282 492 302 489L912 409Q932 408 936 428L1002 796Q1004 818 984 820L345 905Z"/>
<circle cx="310" cy="424" r="29" fill="#ff4d6a"/>
<circle cx="410" cy="412" r="29" fill="#ffb40f"/>
<circle cx="509" cy="400" r="29" fill="#3cc15a"/>
<path fill="none" stroke="#3f2bf5" stroke-width="52" stroke-linecap="round" stroke-linejoin="round" d="M515 565L413 682L535 768M692 517L603 792M775 545L878 626L791 728"/>
<path fill="none" stroke="#fff" stroke-width="44" d="M245 635C185 690 135 750 120 815C100 880 180 925 340 915C480 900 640 850 780 780"/>
<path fill="#4a32fb" d="M245 635C90 750 20 860 40 920C70 1000 200 1000 330 990C620 960 930 810 1110 650C1210 560 1240 470 1220 400C1200 340 1140 315 1098 318C1150 340 1180 390 1160 450C1110 600 700 880 340 915C180 925 100 880 120 815C135 750 185 690 245 635Z"/>
<path fill="#ffae0d" d="M1062 122Q1080 232 1185 250Q1080 270 1062 380Q1042 270 940 250Q1042 232 1062 122Z"/>
</svg>`;

export const LOGO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;