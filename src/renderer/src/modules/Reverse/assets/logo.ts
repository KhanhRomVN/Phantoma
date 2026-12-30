// Vẽ lại bằng SVG từ ảnh mẫu, nền trong suốt; viền sáng giúp phần navy không chìm vào nền tối.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="95 230 1055 815" width="1055" height="815">
<defs>
<linearGradient id="h" gradientUnits="userSpaceOnUse" x1="105" y1="0" x2="325" y2="0"><stop offset="0" stop-color="#0796ff"/><stop offset="1" stop-color="#5523fa"/></linearGradient>
<linearGradient id="v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#087cff"/><stop offset="1" stop-color="#4a1ffa"/></linearGradient>
</defs>
<path fill="#091352" stroke="#fbfbfd" stroke-width="14" stroke-linejoin="round" paint-order="stroke" d="M335 335Q340 245 430 244H760L950 425V870Q945 925 890 929H410Q338 925 335 855Z"/>
<path fill="#fbfbfd" d="M388 340Q390 297 432 296H734V385Q738 445 800 449H902V830Q900 872 862 875H430Q390 872 388 832Z"/>
<path fill="url(#v)" d="M752 246Q765 240 778 255L950 425H795Q752 420 752 385Z"/>
<path fill="url(#v)" d="M463 511L603 439Q613 434 624 439L768 511L624 583Q613 589 603 583Z"/>
<path fill="#091352" d="M453 529L605 603V785L462 711Q453 705 453 695Z"/>
<path fill="url(#v)" d="M623 603L776 527V700L623 786Z"/>
<path stroke="url(#h)" stroke-width="48" stroke-linecap="round" d="M185 501H301M130 579H301M152 655H301"/>
<circle cx="881" cy="764" r="175" fill="#fbfbfd"/>
<path stroke="#fbfbfd" stroke-width="104" stroke-linecap="round" d="M1005 885L1090 990"/>
<path stroke="#1b2870" stroke-width="56" d="M975 855L1025 912"/>
<path stroke="#0b1556" stroke-width="80" stroke-linecap="round" d="M1012 915L1092 990"/>
<circle cx="881" cy="764" r="137" fill="#fbfbfd" stroke="#0b1556" stroke-width="50"/>
<circle cx="881" cy="764" r="96" fill="#c9cffc"/>
<path fill="none" stroke="#fff" stroke-width="24" stroke-linecap="round" d="M816 756Q826 718 862 701"/>
</svg>`;

export const LOGO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;