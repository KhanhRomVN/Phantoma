/**
 * Report routes — mounted at /emulate-targets.
 */

import { Router } from 'express';
import type { ReportController } from '../controllers/report.controller';
import { reportCodeController } from '../controllers/report-code.controller';

export function createReportRoutes(controller: ReportController): Router {
  const router = Router();

  router.get('/:targetId/reports', controller.list);
  router.post('/:targetId/reports', controller.create);
  router.get('/:targetId/reports/:reportId', controller.get);
  router.put('/:targetId/reports/:reportId', controller.update);
  router.delete('/:targetId/reports/:reportId', controller.remove);

  const files = '/:targetId/reports/:reportId/files';
  router.get(files, reportCodeController.list);
  router.get(`${files}/:name`, reportCodeController.read);
  router.put(`${files}/:name`, reportCodeController.write);
  router.delete(`${files}/:name`, reportCodeController.remove);
  router.get('/:targetId/reports/:reportId/code-dir', reportCodeController.dir);

  return router;
}
