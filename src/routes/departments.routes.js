import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

/**
 * @openapi
 * tags:
 *   - name: Departments
 *     description: CRUD de departamentos (tabla `departments`)
 *
 * components:
 *   schemas:
 *     Salary:
 *       type: object
 *       properties:
 *         :   { type: string, example: "d001" }
 *         dept_name: { type: string, example: "Human Resources" }
 */

/**
 * @openapi
 * /api/departments:
 *   get:
 *     tags: [Departments]
 *     summary: Listar departamentos
 *     responses:
 *       200:
 *         description: OK
 */
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT dept_no, dept_name FROM departments ORDER BY dept_no'
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error listando departamentos' });
  }
});

export default router;
