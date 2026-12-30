// Vẽ lại bằng SVG từ ảnh mẫu, nền trong suốt.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="50 230 1170 730" width="1170" height="730">
<path fill="#0e1233" stroke="#fff" stroke-width="8" paint-order="stroke" d="M212 385Q210 325 265 305L500 256Q548 250 570 275L612 324L820 312Q880 312 888 372L940 700Q945 870 870 888L375 951Q440 915 520 900L300 870Q275 865 270 835Z"/>
<path fill="#4b32fa" d="M272 378Q270 352 298 344L525 312Q548 310 560 325L590 362L815 350Q845 350 850 390L870 520L330 700Z"/>
<path fill="#0e1233" stroke="#fff" stroke-width="20" stroke-linejoin="round" d="M312 857L345 490Q350 450 395 445L945 397Q992 394 996 440L1000 700L760 800Z"/>
<circle cx="642" cy="585" r="79" fill="#fff"/>
<path fill="#fff" d="M492 802Q500 680 640 678Q760 678 775 770Q660 805 492 802Z"/>
<path fill="#4b32fa" stroke="#fff" stroke-width="14" paint-order="stroke" d="M232 631C130 710 65 790 68 850C75 920 170 945 300 937C560 915 850 800 1060 660C1180 580 1215 510 1195 465C1170 425 1090 420 1020 448C1100 445 1140 470 1130 510C1100 600 920 700 700 780C500 850 290 885 190 850C140 825 135 790 160 735Z"/>
<path fill="#4b32fa" stroke="#fff" stroke-width="22" stroke-linejoin="round" d="M812 632Q900 615 968 562Q1035 615 1124 630Q1125 830 968 918Q825 835 812 632Z"/>
<circle cx="968" cy="707" r="42" fill="#fff"/>
<path fill="#fff" d="M950 735H986L998 806Q998 812 990 812H946Q938 812 938 806Z"/>
<path stroke="#ffb000" stroke-width="44" stroke-linecap="round" d="M1055 270L1005 357M1140 338L1050 395"/>
</svg>`;

export const LOGO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;