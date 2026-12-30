// Vẽ lại bằng SVG từ ảnh mẫu, nền trong suốt; viền xanh giúp thiết bị navy nổi trên nền tối.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="35 170 1190 835" width="1190" height="835">
<defs>
<linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#62d8ff"/><stop offset=".45" stop-color="#2465ff"/><stop offset=".8" stop-color="#3a30f8"/><stop offset="1" stop-color="#9a4cff"/></linearGradient>
<linearGradient id="a" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#4a35f5"/><stop offset="1" stop-color="#52d5ff"/></linearGradient>
<linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1478ff"/><stop offset="1" stop-color="#8a42f5"/></linearGradient>
</defs>
<path fill="url(#a)" d="M455 350C600 265 760 220 905 220C1070 222 1210 310 1210 410C1210 455 1190 495 1168 525L1140 465C1180 380 1150 285 1025 248C870 215 640 265 455 350Z"/>
<g fill="#0b1140" stroke="#3a48d8" stroke-width="10" stroke-linejoin="round">
<path d="M890 485L945 463H1145Q1165 465 1165 485V595L1145 605L1165 620V705L1145 715L1165 725V820Q1165 845 1140 845H885L875 830V720L890 715V615L875 600Z"/>
<rect x="937" y="481" width="228" height="115" rx="20"/>
<rect x="937" y="608" width="228" height="98" rx="14"/>
<rect x="937" y="718" width="228" height="127" rx="20"/>
<path d="M515 790L500 842H435Q422 850 425 873H752Q755 850 735 842H680L668 790Z"/>
<rect x="245" y="388" width="640" height="408" rx="42"/>
</g>
<rect x="283" y="427" width="563" height="300" rx="10" fill="url(#s)"/>
<path fill="#fff" opacity=".1" d="M760 427H830L530 727H355Z"/>
<circle cx="594" cy="761" r="15" fill="#5668d8"/>
<path stroke="#26358c" stroke-width="28" stroke-linecap="round" d="M1033 541H1118M1033 658H1118M1033 767H1118"/>
<circle cx="987" cy="541" r="17" fill="#45d8ff"/>
<circle cx="987" cy="658" r="17" fill="#4cf594"/>
<circle cx="987" cy="767" r="17" fill="#a050ff"/>
<path fill="url(#b)" d="M135 690C75 750 45 800 48 845C55 935 190 990 310 990C530 985 750 880 895 798C700 885 510 945 330 940C200 935 100 900 98 820C98 775 112 730 135 690Z"/>
<rect x="127" y="510" width="230" height="367" rx="44" fill="#0b1140" stroke="#5a70f0" stroke-width="10"/>
<rect x="151" y="533" width="183" height="306" rx="26" fill="url(#s)"/>
<path fill="#0b1140" d="M192 530H293Q288 553 268 553H216Q196 553 192 530Z"/>
<circle cx="962" cy="243" r="61" fill="#3a32f0" stroke="#7a58ff" stroke-width="7"/>
<circle cx="962" cy="243" r="27" fill="#a8e4ff"/>
</svg>`;

export const LOGO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;