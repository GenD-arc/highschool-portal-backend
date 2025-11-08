const { query, transaction } = require('../config/database');

class GradingPeriod {
  // ==================== BASIC CRUD OPERATIONS ====================

  /**
   * Get all grading periods with filters
   */
  static async getAll(filters = {}) {
    let sql = `
      SELECT period_id, school_year, yearlevel, grading_period, period_type,
             start_date, end_date, grade_input_start, grade_input_end, 
             is_open, created_at
      FROM grading_periods
      WHERE 1=1
    `;
    const params = [];

    if (filters.school_year) {
      sql += ' AND school_year = ?';
      params.push(filters.school_year);
    }

    if (filters.yearlevel) {
      sql += ' AND yearlevel = ?';
      params.push(filters.yearlevel);
    }

    if (filters.period_type) {
      sql += ' AND period_type = ?';
      params.push(filters.period_type);
    }

    if (filters.is_open !== undefined) {
      sql += ' AND is_open = ?';
      params.push(filters.is_open ? 1 : 0);
    }

    sql += ' ORDER BY school_year DESC, yearlevel, period_id';

    if (filters.limit && filters.offset !== undefined) {
      sql += ' LIMIT ? OFFSET ?';
      params.push(parseInt(filters.limit), parseInt(filters.offset));
    }

    return await query(sql, params);
  }

  /**
   * Count grading periods with filters
   */
  static async count(filters = {}) {
    let sql = 'SELECT COUNT(*) as total FROM grading_periods WHERE 1=1';
    const params = [];

    if (filters.school_year) {
      sql += ' AND school_year = ?';
      params.push(filters.school_year);
    }

    if (filters.yearlevel) {
      sql += ' AND yearlevel = ?';
      params.push(filters.yearlevel);
    }

    if (filters.period_type) {
      sql += ' AND period_type = ?';
      params.push(filters.period_type);
    }

    if (filters.is_open !== undefined) {
      sql += ' AND is_open = ?';
      params.push(filters.is_open ? 1 : 0);
    }

    const results = await query(sql, params);
    return results[0].total;
  }

  /**
   * Get grading period by ID
   */
  static async findById(periodId) {
    const sql = `
      SELECT period_id, school_year, yearlevel, grading_period, period_type,
             start_date, end_date, grade_input_start, grade_input_end, 
             is_open, created_at
      FROM grading_periods
      WHERE period_id = ?
    `;
    const results = await query(sql, [periodId]);
    return results[0] || null;
  }

  /**
   * Create new grading period
   */
  static async create(periodData) {
    const {
      school_year,
      yearlevel,
      grading_period,
      period_type,
      start_date,
      end_date,
      grade_input_start,
      grade_input_end,
      is_open
    } = periodData;

    // Check for duplicate
    const existing = await query(
      `SELECT period_id FROM grading_periods 
       WHERE school_year = ? AND yearlevel = ? AND grading_period = ?`,
      [school_year, yearlevel, grading_period]
    );

    if (existing.length > 0) {
      throw new Error('Grading period already exists for this year level and school year');
    }

    const sql = `
      INSERT INTO grading_periods 
      (school_year, yearlevel, grading_period, period_type, start_date, end_date,
       grade_input_start, grade_input_end, is_open)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const result = await query(sql, [
      school_year,
      yearlevel,
      grading_period,
      period_type,
      start_date,
      end_date,
      grade_input_start || null,
      grade_input_end || null,
      is_open ? 1 : 0
    ]);

    return { period_id: result.insertId };
  }

  /**
   * Update grading period
   */
  static async update(periodId, updateData) {
    const {
      grading_period,
      start_date,
      end_date,
      grade_input_start,
      grade_input_end,
      is_open
    } = updateData;

    const updates = [];
    const params = [];

    if (grading_period) {
      updates.push('grading_period = ?');
      params.push(grading_period);
    }
    if (start_date) {
      updates.push('start_date = ?');
      params.push(start_date);
    }
    if (end_date) {
      updates.push('end_date = ?');
      params.push(end_date);
    }
    if (grade_input_start !== undefined) {
      updates.push('grade_input_start = ?');
      params.push(grade_input_start || null);
    }
    if (grade_input_end !== undefined) {
      updates.push('grade_input_end = ?');
      params.push(grade_input_end || null);
    }
    if (is_open !== undefined) {
      updates.push('is_open = ?');
      params.push(is_open ? 1 : 0);
    }

    if (updates.length === 0) {
      return null;
    }

    params.push(periodId);
    const sql = `UPDATE grading_periods SET ${updates.join(', ')} WHERE period_id = ?`;

    return await query(sql, params);
  }

  /**
   * Delete grading period
   */
  static async delete(periodId) {
    // Check if there are grade records
    const [grades] = await query(
      'SELECT COUNT(*) as count FROM grade_records WHERE period_id = ?',
      [periodId]
    );

    if (grades[0].count > 0) {
      throw new Error('Cannot delete grading period with existing grade records');
    }

    const sql = 'DELETE FROM grading_periods WHERE period_id = ?';
    return await query(sql, [periodId]);
  }

  // ==================== PERIOD STATUS MANAGEMENT ====================

  /**
   * Open grading period for grade submission
   */
  static async open(periodId) {
    const sql = 'UPDATE grading_periods SET is_open = 1 WHERE period_id = ?';
    return await query(sql, [periodId]);
  }

  /**
   * Close grading period
   */
  static async close(periodId) {
    return await transaction(async (connection) => {
      // Close the period
      await connection.execute(
        'UPDATE grading_periods SET is_open = 0 WHERE period_id = ?',
        [periodId]
      );

      // Lock all grade submissions for this period
      await connection.execute(
        'UPDATE grade_submissions SET can_edit = 0 WHERE period_id = ?',
        [periodId]
      );

      return { period_id: periodId };
    });
  }

  /**
   * Get open grading periods
   */
  static async getOpen(schoolYear = null, yearlevel = null) {
    let sql = `
      SELECT period_id, school_year, yearlevel, grading_period, period_type,
             start_date, end_date, grade_input_start, grade_input_end, is_open
      FROM grading_periods
      WHERE is_open = 1
    `;
    const params = [];

    if (schoolYear) {
      sql += ' AND school_year = ?';
      params.push(schoolYear);
    }

    if (yearlevel) {
      sql += ' AND yearlevel = ?';
      params.push(yearlevel);
    }

    sql += ' ORDER BY yearlevel, period_id';

    return await query(sql, params);
  }

  /**
   * Get current grading periods (based on date)
   */
  static async getCurrent(schoolYear = null) {
    let sql = `
      SELECT period_id, school_year, yearlevel, grading_period, period_type,
             start_date, end_date, grade_input_start, grade_input_end, is_open
      FROM grading_periods
      WHERE CURDATE() BETWEEN start_date AND end_date
    `;
    const params = [];

    if (schoolYear) {
      sql += ' AND school_year = ?';
      params.push(schoolYear);
    }

    sql += ' ORDER BY yearlevel';

    return await query(sql, params);
  }

  /**
   * Check if grading period is open for submissions
   */
  static async isOpenForSubmission(periodId) {
    const sql = `
      SELECT is_open, grade_input_start, grade_input_end
      FROM grading_periods
      WHERE period_id = ?
    `;
    const results = await query(sql, [periodId]);

    if (results.length === 0) {
      return false;
    }

    const period = results[0];

    // If not marked as open, return false
    if (!period.is_open) {
      return false;
    }

    // If grade input dates are set, check if within range
    if (period.grade_input_start && period.grade_input_end) {
      const now = new Date();
      const startDate = new Date(period.grade_input_start);
      const endDate = new Date(period.grade_input_end);
      
      return now >= startDate && now <= endDate;
    }

    // If no input dates set, just check is_open flag
    return true;
  }

  // ==================== PERIOD GENERATION ====================

  /**
   * Generate standard grading periods for a school year and year level
   * JHS (7-10): 4 Quarters
   * SHS (11-12): 2 Semesters (Prelim & Finals each)
   */
  static async generateForYearLevel(schoolYear, yearlevel) {
    const [startYearStr] = schoolYear.split('-');
    const startYear = parseInt(startYearStr);

    const isJHS = ['7', '8', '9', '10'].includes(yearlevel.toString());
    const isSHS = ['11', '12'].includes(yearlevel.toString());

    const periods = [];

    if (isJHS) {
      // Generate 4 quarters for JHS
      const quarterDates = [
        { name: '1st Quarter', start: `${startYear}-08-01`, end: `${startYear}-10-15` },
        { name: '2nd Quarter', start: `${startYear}-10-16`, end: `${startYear}-12-20` },
        { name: '3rd Quarter', start: `${startYear + 1}-01-06`, end: `${startYear + 1}-03-21` },
        { name: '4th Quarter', start: `${startYear + 1}-03-24`, end: `${startYear + 1}-05-30` }
      ];

      for (const quarter of quarterDates) {
        const startDate = new Date(quarter.start);
        const endDate = new Date(quarter.end);
        
        // Grade input window: last 5 days before end + 5 days after
        const inputStart = new Date(endDate);
        inputStart.setDate(inputStart.getDate() - 5);
        
        const inputEnd = new Date(endDate);
        inputEnd.setDate(inputEnd.getDate() + 5);

        periods.push({
          school_year: schoolYear,
          yearlevel: yearlevel.toString(),
          grading_period: quarter.name,
          period_type: 'Quarter',
          start_date: quarter.start,
          end_date: quarter.end,
          grade_input_start: inputStart.toISOString().split('T')[0],
          grade_input_end: inputEnd.toISOString().split('T')[0],
          is_open: false
        });
      }
    } else if (isSHS) {
      // Generate 4 periods for SHS (2 semesters x 2 periods each)
      const semesterDates = [
        { name: '1st Semester - Prelim', start: `${startYear}-08-01`, end: `${startYear}-09-30` },
        { name: '1st Semester - Finals', start: `${startYear}-10-01`, end: `${startYear}-11-30` },
        { name: '2nd Semester - Prelim', start: `${startYear + 1}-01-06`, end: `${startYear + 1}-02-28` },
        { name: '2nd Semester - Finals', start: `${startYear + 1}-03-01`, end: `${startYear + 1}-05-30` }
      ];

      for (const semester of semesterDates) {
        const startDate = new Date(semester.start);
        const endDate = new Date(semester.end);
        
        // Grade input window: last 5 days before end + 5 days after
        const inputStart = new Date(endDate);
        inputStart.setDate(inputStart.getDate() - 5);
        
        const inputEnd = new Date(endDate);
        inputEnd.setDate(inputEnd.getDate() + 5);

        periods.push({
          school_year: schoolYear,
          yearlevel: yearlevel.toString(),
          grading_period: semester.name,
          period_type: 'Semester',
          start_date: semester.start,
          end_date: semester.end,
          grade_input_start: inputStart.toISOString().split('T')[0],
          grade_input_end: inputEnd.toISOString().split('T')[0],
          is_open: false
        });
      }
    }

    return periods;
  }

  /**
   * Bulk create grading periods
   */
  static async bulkCreate(periods) {
    return await transaction(async (connection) => {
      const results = [];

      for (const period of periods) {
        try {
          const [result] = await connection.execute(
            `INSERT INTO grading_periods 
             (school_year, yearlevel, grading_period, period_type, start_date, end_date,
              grade_input_start, grade_input_end, is_open)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              period.school_year,
              period.yearlevel,
              period.grading_period,
              period.period_type,
              period.start_date,
              period.end_date,
              period.grade_input_start || null,
              period.grade_input_end || null,
              period.is_open ? 1 : 0
            ]
          );
          results.push({ 
            period_id: result.insertId, 
            grading_period: period.grading_period,
            status: 'created' 
          });
        } catch (error) {
          results.push({ 
            grading_period: period.grading_period,
            status: 'failed', 
            error: error.message 
          });
        }
      }

      return results;
    });
  }

  /**
   * Generate and create all grading periods for a school year
   */
  static async generateAllForSchoolYear(schoolYear) {
    const allPeriods = [];

    // Generate for JHS (7-10)
    for (let level = 7; level <= 10; level++) {
      const periods = await this.generateForYearLevel(schoolYear, level.toString());
      allPeriods.push(...periods);
    }

    // Generate for SHS (11-12)
    for (let level = 11; level <= 12; level++) {
      const periods = await this.generateForYearLevel(schoolYear, level.toString());
      allPeriods.push(...periods);
    }

    // Bulk create
    const results = await this.bulkCreate(allPeriods);

    return {
      totalGenerated: allPeriods.length,
      results
    };
  }

  // ==================== STATISTICS ====================

  /**
   * Get grading period statistics
   */
  static async getStatistics(periodId) {
    const stats = {};

    const period = await this.findById(periodId);
    if (!period) {
      return null;
    }
    stats.period = period;

    // Total grade submissions
    const [submissionCount] = await query(
      `SELECT COUNT(*) as count FROM grade_submissions WHERE period_id = ?`,
      [periodId]
    );
    stats.totalSubmissions = submissionCount[0].count;

    // Total grade records
    const [gradeCount] = await query(
      `SELECT COUNT(*) as count FROM grade_records WHERE period_id = ?`,
      [periodId]
    );
    stats.totalGrades = gradeCount[0].count;

    // Submission rate by subject
    const [submissionsBySubject] = await query(
      `SELECT s.sub_name, COUNT(*) as submissions
       FROM grade_submissions gs
       JOIN subject_info s ON gs.sub_code = s.sub_code AND gs.school_year = s.school_year
       WHERE gs.period_id = ?
       GROUP BY gs.sub_code
       ORDER BY submissions DESC`,
      [periodId]
    );
    stats.submissionsBySubject = submissionsBySubject;

    // Average grade for period
    const [avgGrade] = await query(
      `SELECT ROUND(AVG(final_grade), 2) as average
       FROM grade_records
       WHERE period_id = ?`,
      [periodId]
    );
    stats.averageGrade = avgGrade[0].average;

    return stats;
  }

  /**
   * Get submission progress for a grading period
   */
  static async getSubmissionProgress(periodId) {
    // Get total expected submissions (sections x subjects)
    const [expected] = await query(
      `SELECT COUNT(*) as count
       FROM subject_section_assignments ssa
       JOIN grading_periods gp ON ssa.yearlevel = gp.yearlevel AND ssa.school_year = gp.school_year
       WHERE gp.period_id = ?`,
      [periodId]
    );

    // Get actual submissions
    const [actual] = await query(
      `SELECT COUNT(*) as count FROM grade_submissions WHERE period_id = ?`,
      [periodId]
    );

    const expectedCount = expected[0].count;
    const actualCount = actual[0].count;
    const progress = expectedCount > 0 ? ((actualCount / expectedCount) * 100).toFixed(2) : 0;

    return {
      expected: expectedCount,
      submitted: actualCount,
      pending: expectedCount - actualCount,
      progress: parseFloat(progress)
    };
  }

  // ==================== QUERIES ====================

  /**
   * Get grading periods for a specific year level and school year
   */
  static async getByYearLevel(yearlevel, schoolYear) {
    const sql = `
      SELECT period_id, school_year, yearlevel, grading_period, period_type,
             start_date, end_date, grade_input_start, grade_input_end, is_open
      FROM grading_periods
      WHERE yearlevel = ? AND school_year = ?
      ORDER BY period_id
    `;
    return await query(sql, [yearlevel, schoolYear]);
  }

  /**
   * Copy grading periods from one school year to another
   */
  static async copyToNewYear(fromSchoolYear, toSchoolYear) {
    return await transaction(async (connection) => {
      const [periods] = await connection.execute(
        `SELECT yearlevel, grading_period, period_type, 
                DATEDIFF(end_date, start_date) as duration_days,
                DATEDIFF(grade_input_end, grade_input_start) as input_duration
         FROM grading_periods
         WHERE school_year = ?`,
        [fromSchoolYear]
      );

      const [fromYear] = fromSchoolYear.split('-').map(Number);
      const [toYear] = toSchoolYear.split('-').map(Number);
      const yearDiff = toYear - fromYear;

      let copiedCount = 0;

      for (const period of periods) {
        // Adjust dates by year difference
        const [originalPeriods] = await connection.execute(
          `SELECT start_date, end_date, grade_input_start, grade_input_end
           FROM grading_periods
           WHERE school_year = ? AND yearlevel = ? AND grading_period = ?`,
          [fromSchoolYear, period.yearlevel, period.grading_period]
        );

        if (originalPeriods.length > 0) {
          const orig = originalPeriods[0];
          const newStartDate = new Date(orig.start_date);
          newStartDate.setFullYear(newStartDate.getFullYear() + yearDiff);

          const newEndDate = new Date(orig.end_date);
          newEndDate.setFullYear(newEndDate.getFullYear() + yearDiff);

          let newInputStart = null;
          let newInputEnd = null;

          if (orig.grade_input_start && orig.grade_input_end) {
            newInputStart = new Date(orig.grade_input_start);
            newInputStart.setFullYear(newInputStart.getFullYear() + yearDiff);

            newInputEnd = new Date(orig.grade_input_end);
            newInputEnd.setFullYear(newInputEnd.getFullYear() + yearDiff);
          }

          try {
            await connection.execute(
              `INSERT INTO grading_periods 
               (school_year, yearlevel, grading_period, period_type, start_date, end_date,
                grade_input_start, grade_input_end, is_open)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
              [
                toSchoolYear,
                period.yearlevel,
                period.grading_period,
                period.period_type,
                newStartDate.toISOString().split('T')[0],
                newEndDate.toISOString().split('T')[0],
                newInputStart ? newInputStart.toISOString().split('T')[0] : null,
                newInputEnd ? newInputEnd.toISOString().split('T')[0] : null
              ]
            );
            copiedCount++;
          } catch (error) {
            // Skip if duplicate
            if (error.code !== 'ER_DUP_ENTRY') {
              throw error;
            }
          }
        }
      }

      return { copiedCount, totalPeriods: periods.length };
    });
  }
}

module.exports = GradingPeriod;