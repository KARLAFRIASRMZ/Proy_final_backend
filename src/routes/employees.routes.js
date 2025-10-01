import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

/**
 * @openapi
 * tags:
 *   - name: Employees
 *     description: CRUD de empleados (tabla `employees`)
 *
 * components:
 *   schemas:
 *     Employee:
 *       type: object
 *       properties:
 *         emp_no:     { type: integer, example: 500001 }
 *         birth_date: { type: string, format: date, example: "1990-05-21" }
 *         first_name: { type: string, example: "Maria" }
 *         last_name:  { type: string, example: "Lopez" }
 *         gender:     { type: string, enum: [M, F], example: "F" }
 *         hire_date:  { type: string, format: date, example: "2024-01-15" }
 *     EmployeeCreate:
 *       type: object
 *       required: [birth_date, first_name, last_name, gender, hire_date]
 *       properties:
 *         birth_date: { type: string, format: date }
 *         first_name: { type: string }
 *         last_name:  { type: string }
 *         gender:     { type: string, enum: [M, F] }
 *         hire_date:  { type: string, format: date }
 *     EmployeeUpdate:
 *       type: object
 *       properties:
 *         birth_date: { type: string, format: date }
 *         first_name: { type: string }
 *         last_name:  { type: string }
 *         gender:     { type: string, enum: [M, F] }
 *         hire_date:  { type: string, format: date }
 */

// Helper: obtener siguiente emp_no (la tabla no es AUTO_INCREMENT)
async function nextEmpNo() {
  const [[{ mx }]] = await pool.query('SELECT MAX(emp_no) AS mx FROM employees');
  return (mx || 0) + 1;
}

/**
 * @openapi
 * /api/employees:
 *   get:
 *     tags: [Employees]
 *     summary: Listar empleados (paginado + búsqueda)
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: pageSize
 *         schema: { type: integer, default: 10 }
 *       - in: query
 *         name: q
 *         schema: { type: string }
 *         description: Búsqueda por nombre o apellido
 *     responses:
 *       200:
 *         description: OK
 */
router.get('/', async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const pageSize = Math.min(Math.max(parseInt(req.query.pageSize || '10', 10), 1), 100);
    const q = (req.query.q || '').trim();

    const where = q ? 'WHERE first_name LIKE ? OR last_name LIKE ?' : '';
    const params = q ? [`%${q}%`, `%${q}%`] : [];

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM employees ${where}`,
      params
    );

const qEmpdepto = `SELECT a.emp_no,a.first_name,a.last_name, a.gender, a.birth_date, a.hire_date, b.dept_no,c.dept_name,d.salary FROM employees.employees a
inner join employees.dept_emp b on a.emp_no = b.emp_no
inner join departments c on b.dept_no = c.dept_no
inner join salaries d on a.emp_no = d.emp_no
${where}
order by a.emp_no desc  LIMIT ? OFFSET ?`;

    const offset = (page - 1) * pageSize;
    const [rows] = await pool.query(
      qEmpdepto,
      [...params, pageSize, offset]
    );

    res.json({
      data: rows,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error listando empleados' });
  }
});

/**
 * @openapi
 * /api/employees/{emp_no}:
 *   get:
 *     tags: [Employees]
 *     summary: Obtener empleado por emp_no
 *     parameters:
 *       - in: path
 *         name: emp_no
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: OK }
 *       404: { description: No encontrado }
 */

router.get('/:emp_no', async (req, res) => {

  const emp_no = Number(req.params.emp_no);
  if (Number.isNaN(emp_no)) {
    return res.status(400).json({ error: "emp_no inválido" });
  }

  try {
    //const emp_no = parseInt(req.params.emp_no, 10);
    const [rows] = await pool.query(
       'SELECT emp_no, birth_date, first_name, last_name, gender, hire_date FROM employees WHERE emp_no = ?',
      [emp_no]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Empleado no encontrado' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error obteniendo empleado' });
  }
});

/**
 * @openapi
 * /api/employees:
 *   post:
 *     tags: [Employees]
 *     summary: Crear empleado
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/EmployeeCreate' }
 *     responses:
 *       201: { description: Creado }
 */
router.post('/', async (req, res) => {
  const { birth_date, first_name, last_name, gender, hire_date, dept_no, salary } = req.body || {};
  if (!birth_date || !first_name || !last_name || !gender || !hire_date || !dept_no || !salary) {
    return res.status(400).json({ error: 'Faltan campos requeridos' });
  }
  try {
    const emp_no = await nextEmpNo();
    await pool.query(
      `INSERT INTO employees (emp_no, birth_date, first_name, last_name, gender, hire_date)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [emp_no, birth_date, first_name, last_name, gender, hire_date]
    );

        // Insertar relación con departamento
    await pool.query(
      `INSERT INTO dept_emp (emp_no, dept_no, from_date, to_date)
       VALUES (?, ?, CURDATE(), '9999-01-01')`,
      [emp_no, dept_no]
    );

    // Insertar relación con Salario
    await pool.query(
      `INSERT INTO salaries (emp_no, salary, from_date, to_date)
       VALUES (?, ?, CURDATE(), '9999-01-01')`,
      [emp_no, salary]
    );


    res.status(201).json({ emp_no, birth_date, first_name, last_name, gender, hire_date, dept_no });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error creando empleado' });
  }
});

/**
 * @openapi
 * /api/employees/{emp_no}:
 *   put:
 *     tags: [Employees]
 *     summary: Actualizar empleado
 *     parameters:
 *       - in: path
 *         name: emp_no
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/EmployeeUpdate' }
 *     responses:
 *       200: { description: OK }
 *       400: { description: Nada que actualizar }
 *       404: { description: No encontrado }
 */
router.put('/:emp_no', async (req, res) => {
  try {
    const emp_no = parseInt(req.params.emp_no, 10);
    const fields = ['birth_date', 'first_name', 'last_name', 'gender', 'hire_date'];
    const updates = [];
    const values = [];

    for (const f of fields) {
      if (req.body?.[f] !== undefined) {
        updates.push(`${f} = ?`);
        values.push(req.body[f]);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'Nada que actualizar' });
    }

    values.push(emp_no);
    const [result] = await pool.query(
      `UPDATE employees SET ${updates.join(', ')} WHERE emp_no = ?`,
      values
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }

    const [rows] = await pool.query(
      'SELECT emp_no, birth_date, first_name, last_name, gender, hire_date FROM employees WHERE emp_no = ?',
      [emp_no]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error actualizando empleado' });
  }
});

/**
 * @openapi
 * /api/employees/{emp_no}:
 *   delete:
 *     tags: [Employees]
 *     summary: Borrar empleado (limpia registros relacionados)
 *     parameters:
 *       - in: path
 *         name: emp_no
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       204: { description: Borrado }
 *       404: { description: No encontrado }
 */
router.delete('/:emp_no', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const emp_no = parseInt(req.params.emp_no, 10);

    await conn.beginTransaction();

    const [exists] = await conn.query('SELECT 1 FROM employees WHERE emp_no = ?', [emp_no]);
    if (exists.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }

    // Limpiar dependencias comunes de la BD de ejemplo
    await conn.query('DELETE FROM dept_manager WHERE emp_no = ?', [emp_no]);
    await conn.query('DELETE FROM dept_emp     WHERE emp_no = ?', [emp_no]);
    await conn.query('DELETE FROM titles       WHERE emp_no = ?', [emp_no]);
    await conn.query('DELETE FROM salaries     WHERE emp_no = ?', [emp_no]);

    const [result] = await conn.query('DELETE FROM employees WHERE emp_no = ?', [emp_no]);

    await conn.commit();
    conn.release();

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Empleado no encontrado' });
    }

    res.status(204).send();
  } catch (err) {
    console.error(err);
    try { await conn.rollback(); } catch {}
    try { conn.release(); } catch {}
    res.status(500).json({ error: 'Error borrando empleado' });
  }
});


export default router;
