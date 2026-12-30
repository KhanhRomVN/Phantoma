// Vẽ lại bằng SVG từ ảnh mẫu, nền trong suốt; viền sáng giúp khay navy nổi trên nền tối.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="205 275 910 730" width="910" height="730">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a84f0"/><stop offset="1" stop-color="#20da80"/></linearGradient>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#159cff"/><stop offset="1" stop-color="#0860c8"/></linearGradient>
<linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a36ff"/><stop offset="1" stop-color="#3a2ce0"/></linearGradient>
</defs>
<path fill="#0e1747" stroke="#4a68d0" stroke-width="8" d="M352 410Q362 376 400 376H890Q915 380 920 410L945 660H265L290 490Q298 455 345 455Z"/>
<path fill="url(#g)" d="M465 355L490 310Q500 292 520 292H800Q828 292 838 315L885 500H450Z"/>
<path fill="url(#b)" stroke="#8fd0ff" stroke-width="6" d="M392 430L405 385Q412 358 445 358H790Q815 360 822 385L868 540H370Z"/>
<path fill="url(#p)" stroke="#d0b8ff" stroke-width="6" d="M320 575L350 455Q360 432 390 432H740Q766 434 773 458L815 575Z"/>
<path fill="#111d5c" stroke="#6f9cf5" stroke-width="8" stroke-linejoin="round" d="M222 605Q222 574 255 574H748L930 470Q975 455 980 505L985 830L860 910Q845 915 825 915H265Q225 910 222 870Z"/>
<rect x="357" y="679" width="258" height="140" rx="24" fill="#f7f8fc"/>
<path stroke="#b4bad6" stroke-width="28" stroke-linecap="round" d="M408 729H564M408 777H564"/>
<path stroke="#1c2668" stroke-width="56" stroke-linecap="round" d="M930 830L985 885"/>
<path stroke="#0a1038" stroke-width="74" stroke-linecap="round" d="M978 880L1060 955"/>
<circle cx="837" cy="717" r="160" fill="#101a50" stroke="#6660ff" stroke-width="14"/>
<circle cx="837" cy="717" r="142" fill="none" stroke="#fff" stroke-width="12"/>
<circle cx="837" cy="717" r="101" fill="#b9c0fa" stroke="#fff" stroke-width="18"/>
<path stroke="#fff" stroke-width="30" stroke-linecap="round" d="M882 668Q898 680 904 698"/>
</svg>`;

export const LOGO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;