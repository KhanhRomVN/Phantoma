import { Router, Response } from 'express';
import { targetService } from '../services/target.service';

const router = Router();

// Chỉ chặn website bên ngoài; origin 'null' vẫn được phép cho bản đóng gói (file://), muốn chặt hơn thì thêm token.
const LOCAL_ORIGIN = /^(null|file:\/\/.*|https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;

router.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !LOCAL_ORIGIN.test(origin)) {
    return res.status(403).json({ success: false, error: 'Origin not allowed' });
  }
  next();
});

function handle(res: Response, action: () => unknown): void {
  try {
    res.json({ success: true, data: action() });
  } catch (error: any) {
    console.error('[Target Routes] Request failed:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

router.get('/', (_req, res) => handle(res, () => targetService.listTargets()));

router.post('/', (_req, res) => handle(res, () => targetService.createTarget()));

router.get('/:targetId/files', (req, res) =>
  handle(res, () => targetService.readTargetFiles(req.params.targetId)),
);

router.get('/:targetId/fs', (req, res) =>
  handle(res, () => targetService.readTargetFs(req.params.targetId)),
);

router.put('/:targetId/files/:fileName', (req, res) =>
  handle(res, () =>
    targetService.writeTargetFile(req.params.targetId, req.params.fileName, req.body.content),
  ),
);

router.delete('/:targetId', (req, res) =>
  handle(res, () => targetService.deleteTarget(req.params.targetId)),
);

export default router;