import express, { Request, Response, NextFunction } from 'express';

const router = express.Router();

router.get("/", (req: Request, res: Response, next: NextFunction) => {
  res.send([1, 2, 3, 4, 5]);
});

export default router;