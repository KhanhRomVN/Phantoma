// Vẽ lại bằng SVG từ ảnh mẫu; thêm viền sáng để phần màu navy không chìm vào nền tối.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="120 185 840 640" width="840" height="640">
<g stroke="#fbfbfd" stroke-width="20" stroke-linejoin="round" paint-order="stroke" fill="#10163a">
<rect x="140" y="206" width="699" height="499" rx="58"/>
<path d="M428 724H557L566 759H626Q654 761 654 786V795Q653 804 642 804H341Q330 804 329 795V786Q330 761 357 759H419Z"/>
</g>
<rect x="192" y="257" width="594" height="354" rx="10" fill="#fbfbfd"/>
<g fill="#4330dc">
<rect x="237" y="461" width="61" height="115" rx="10"/>
<rect x="326" y="404" width="61" height="172" rx="10"/>
<rect x="415" y="346" width="61" height="230" rx="10"/>
<rect x="504" y="304" width="62" height="272" rx="10"/>
</g>
<circle cx="710" cy="501" r="182" fill="#fbfbfd"/>
<path d="M822 630L918 726" stroke="#fbfbfd" stroke-width="88" stroke-linecap="round"/>
<path d="M775 597L840 660" stroke="#10163a" stroke-width="46"/>
<path d="M832 650L908 716" stroke="#10163a" stroke-width="66" stroke-linecap="round"/>
<circle cx="710" cy="501" r="147" fill="#fbfbfd" stroke="#10163a" stroke-width="34"/>
<path d="M632 545L674 498L758 545M674 498L720 520L773 447" fill="none" stroke="#4330dc" stroke-width="19"/>
<g fill="#4330dc">
<circle cx="632" cy="545" r="24"/>
<circle cx="674" cy="498" r="26"/>
<circle cx="758" cy="545" r="28"/>
<circle cx="773" cy="447" r="28"/>
</g>
</svg>`;

export const LOGO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;