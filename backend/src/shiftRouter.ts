import { Router } from 'express';
import { shiftsRepo } from './shiftsRepo';
import { shiftSchema, paginationSchema } from './validation';
import { HttpError } from './error';

export const shiftsRouter = Router();

const parseId = (raw: string): number => {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid id');
  return id;
};

shiftsRouter.get('/', async (req, res) => {
  const { page, limit } = paginationSchema.parse(req.query);
  const { data, total } = await shiftsRepo.getPage(page, limit);
  res.json({
    data,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

shiftsRouter.get('/members', async (_req, res) => {
  res.json(await shiftsRepo.getMembers());
});

shiftsRouter.get('/today', async (_req, res) => {
  res.json(await shiftsRepo.getToday(new Date()));
});

shiftsRouter.get('/current', async (_req, res) => {
  res.json(await shiftsRepo.getCurrentAt(new Date()));
});

shiftsRouter.post('/', async (req, res) => {
  const data = shiftSchema.parse(req.body);
  res.status(201).json(await shiftsRepo.create(data));
});

shiftsRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const data = shiftSchema.parse(req.body);
  const updated = await shiftsRepo.update(id, data);
  if (!updated) throw new HttpError(404, 'Shift not found');
  res.json(updated);
});

shiftsRouter.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!(await shiftsRepo.remove(id))) throw new HttpError(404, 'Shift not found');
  res.status(204).send();
});