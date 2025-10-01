import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

/**
 * @openapi
 * /api/employees/top-salaries:
 *   get:
 *     tags: [Employees]
 *     summary: Obtener empleados con los sueldos más altos
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Número de empleados a devolver
 *     responses:
 *       200:
 *         description: Lista de empleados con mayores sueldos
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   emp_no:     { type: integer, example: 100001 }
 *                   first_name: { type: string, example: "Juan" }
 *                   last_name:  { type: string, example: "Pérez" }
 *                   salary:     { type: integer, example: 120000 }
 */


router.get('/top-salaries', async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '10', 10), 100);

  try {
    const [rows] = await pool.query(`
      SELECT e.emp_no, e.first_name, e.last_name, s.salary
      FROM employees e
      INNER JOIN salaries s ON e.emp_no = s.emp_no
      WHERE s.to_date = '9999-01-01'
      ORDER BY s.salary desc
      LIMIT ${limit}
    `);

    res.json(rows);
  } catch (err) {
    console.error("❌ Error SQL:", err);
    res.status(500).json({ error: 'Error obteniendo empleados con sueldos altos' });
  }
});

/**
 * @openapi
 * /api/employees/top-salaries:
 *   get:
 *     tags: [Employees]
 *     summary: Obtener empleados con los sueldos más altos
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Número de empleados a devolver
 *     responses:
 *       200:
 *         description: Lista de empleados con mayores sueldos
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   emp_no:     { type: integer, example: 100001 }
 *                   first_name: { type: string, example: "Juan" }
 *                   last_name:  { type: string, example: "Pérez" }
 *                   salary:     { type: integer, example: 120000 }
 */


router.get('/lowest-salaries', async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit || '10', 10), 100);

  try {
    const [rows] = await pool.query(`
      SELECT e.emp_no, e.first_name, e.last_name, s.salary
      FROM employees e
      INNER JOIN salaries s ON e.emp_no = s.emp_no
      WHERE s.to_date = '9999-01-01'
      ORDER BY s.salary asc
      LIMIT ${limit}
    `);

    res.json(rows);
  } catch (err) {
    console.error("❌ Error SQL:", err);
    res.status(500).json({ error: 'Error obteniendo empleados con sueldos altos' });
  }
});

export default router;