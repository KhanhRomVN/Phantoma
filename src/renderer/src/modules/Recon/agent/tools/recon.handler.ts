/**
 * Recon Renderer-side Handlers
 * 
 * Mỗi handler xử lý một tool recon: gọi IPC tương ứng và format kết quả.
 * Main process handlers are in: src/main/services/recon/
 */

export { ListTabsHandler } from './list-tabs/list-tabs.handler';
export { CreateTabHandler } from './create-tab/create-tab.handler';
export { CloseTabHandler } from './close-tab/close-tab.handler';
export { SwitchTabHandler } from './switch-tab/switch-tab.handler';
export { NavigateHandler } from './navigate/navigate.handler';
export { BackHandler } from './back/back.handler';
export { ForwardHandler } from './forward/forward.handler';
export { ReloadHandler } from './reload/reload.handler';
export { GetPageContentHandler } from './get-page-content/get-page-content.handler';
export { ListElementsHandler } from './list-elements/list-elements.handler';
export { ClickElementHandler } from './click-element/click-element.handler';
export { FillInputHandler } from './fill-input/fill-input.handler';
export { PressKeyHandler } from './press-key/press-key.handler';
export { ScrollHandler } from './scroll/scroll.handler';