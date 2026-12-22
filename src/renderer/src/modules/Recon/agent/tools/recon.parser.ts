/**
 * Barrel re-export — mỗi parser đã được tách ra file riêng.
 * File này giữ lại để các import cũ (`from '../parsers/ReconParser'`) tiếp tục chạy.
 */
export * from './back/back.parser';
export * from './click-element/click-element.parser';
export * from './close-tab/close-tab.parser';
export * from './create-tab/create-tab.parser';
export * from './fill-input/fill-input.parser';
export * from './forward/forward.parser';
export * from './get-page-content/get-page-content.parser';
export * from './list-elements/list-elements.parser';
export * from './list-tabs/list-tabs.parser';
export * from './navigate/navigate.parser';
export * from './press-key/press-key.parser';
export * from './reload/reload.parser';
export * from './scroll/scroll.parser';
export * from './switch-tab/switch-tab.parser';
export * from './capture-screenshot/capture-screenshot.parser';
export * from './select-option/select-option.parser';
export * from './evaluate-js/evaluate-js.parser';
export * from './upload-file/upload-file.parser';
export * from './clear-input/clear-input.parser';
export * from './hover/hover.parser';
export * from './list-frames/list-frames.parser';
export * from './scroll-to-element/scroll-to-element.parser';
export * from './wait-for/wait-for.parser';