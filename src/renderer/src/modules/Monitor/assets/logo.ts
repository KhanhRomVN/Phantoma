// Vẽ lại bằng SVG từ ảnh mẫu; thêm viền sáng để khung navy không chìm vào nền tối.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="160 165 990 855" width="990" height="855">
<rect x="172" y="295" width="834" height="714" rx="88" fill="#10163a" stroke="#fbfbfd" stroke-width="14" paint-order="stroke"/>
<rect x="217" y="439" width="737" height="512" rx="34" fill="#fbfbfd"/>
<circle cx="269" cy="369" r="35" fill="#ff605c"/>
<circle cx="373" cy="369" r="35" fill="#ffc400"/>
<circle cx="478" cy="369" r="35" fill="#9ade8c"/>
<circle cx="344" cy="585" r="83" fill="#0567fa"/>
<circle cx="342" cy="820" r="84" fill="#7136f5"/>
<path stroke="#bbbdc4" stroke-width="35" stroke-linecap="round" d="M479 526H652M479 589H705M479 650H636M479 761H680M479 820H803M479 879H687"/>
<path fill="#4317e0" stroke="#fbfbfd" stroke-width="36" stroke-linejoin="round" paint-order="stroke" d="M860 261C955 261 1032 340 1032 436C1032 520 975 590 898 605L872 658Q861 672 850 658L822 603C747 588 689 520 689 436C689 340 765 261 860 261Z"/>
<path fill="#fff" d="M845 345Q845 323 865 323Q887 323 887 346C920 358 930 385 930 425V450Q932 470 950 485Q960 505 940 506H788Q768 505 776 485Q796 468 796 445V420C796 385 813 357 845 345ZM835 517H896Q890 542 866 542Q840 542 835 517Z"/>
<path fill="#4317e0" d="M708 670Q708 664 716 664H728Q735 664 735 672V718Q735 726 728 726H716Q708 726 708 718ZM743 668Q765 655 761 630Q780 612 782 640L778 660H804Q818 668 808 680Q818 690 807 698Q812 708 801 713Q805 724 790 724H760L743 716Z"/>
<path stroke="#ffc200" stroke-width="48" stroke-linecap="round" d="M1043 203L1006 262M1107 277L1049 307"/>
</svg>`;

export const LOGO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;