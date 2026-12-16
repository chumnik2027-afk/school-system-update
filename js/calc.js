(function (global) {
  'use strict';

  function round2(val) {
    return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
  }

  function fmt(val, decimals) {
    if (val === null || val === undefined || isNaN(val)) return '—';
    return Number(val).toFixed(decimals === undefined ? 2 : decimals);
  }

  function getSubjectsForClass(yearObj, classId) {
    if (!yearObj) return [];
    if (classId && yearObj.classSubjects && Array.isArray(yearObj.classSubjects[classId])) {
      return yearObj.classSubjects[classId];
    }
    return yearObj.defaultSubjects || [];
  }

  function getLeafList(subjects) {
    var leaves = [];
    (subjects || []).forEach(function (subj) {
      if (subj.subSubjects && subj.subSubjects.length > 0) {
        subj.subSubjects.forEach(function (ss) {
          leaves.push({
            id: ss.id,
            name: ss.name,
            parentId: subj.id,
            parentName: subj.name,
            maxScore: Number(ss.maxScore) || 10
          });
        });
      } else {
        leaves.push({
          id: subj.id,
          name: subj.name,
          parentId: subj.id,
          parentName: subj.name,
          maxScore: Number(subj.maxScore) || 10
        });
      }
    });
    return leaves;
  }

  function getSubjectEffectiveMax(subj) {
    if (subj.subSubjects && subj.subSubjects.length > 0) {
      if (subj.calcMode === 'sum') {
        return subj.subSubjects.reduce(function (acc, ss) {
          return acc + (Number(ss.maxScore) || 10);
        }, 0);
      }
      return Number(subj.maxScore) || 10;
    }
    return Number(subj.maxScore) || 10;
  }

  function isValidNum(v) {
    return v !== '' && v !== null && v !== undefined && !isNaN(Number(v));
  }

  function evaluatePeriodForStudent(studentScoresByPeriod, periodId, subjects) {
    var record = (studentScoresByPeriod && studentScoresByPeriod[periodId]) || null;
    var items = (record && record.items) || {};
    var subjectResults = {};
    var totalScore = 0;
    var totalMax = 0;
    var enteredSubjectCount = 0;
    var enteredLeafCount = 0;

    (subjects || []).forEach(function (subj) {
      var effectiveMax = getSubjectEffectiveMax(subj);

      if (subj.subSubjects && subj.subSubjects.length > 0) {
        var subSum = 0;
        var subEnteredMax = 0;
        var subTotalConfiguredMax = 0;
        var subEnteredCount = 0;
        var subValues = {};

        subj.subSubjects.forEach(function (ss) {
          var ssMax = Number(ss.maxScore) || 10;
          subTotalConfiguredMax += ssMax;
          var raw = items[ss.id];
          if (isValidNum(raw)) {
            var num = Number(raw);
            subValues[ss.id] = num;
            subSum += num;
            subEnteredMax += ssMax;
            subEnteredCount += 1;
          } else {
            subValues[ss.id] = null;
          }
        });

        if (subEnteredCount > 0) {
          var subjScore = 0;
          if (subj.calcMode === 'sum') {
            subjScore = subSum;
            totalMax += subEnteredMax;
          } else {
            subjScore = subEnteredMax > 0 ? (subSum / subEnteredMax) * effectiveMax : 0;
            totalMax += effectiveMax;
          }
          subjScore = round2(subjScore);
          totalScore += subjScore;
          enteredSubjectCount += 1;
          enteredLeafCount += subEnteredCount;
          subjectResults[subj.id] = {
            score: subjScore,
            max: effectiveMax,
            enteredMax: subj.calcMode === 'sum' ? subEnteredMax : effectiveMax,
            subValues: subValues,
            enteredCount: subEnteredCount,
            totalSubCount: subj.subSubjects.length,
            configuredMax: subTotalConfiguredMax
          };
        } else {
          subjectResults[subj.id] = {
            score: null,
            max: effectiveMax,
            enteredMax: effectiveMax,
            subValues: subValues,
            enteredCount: 0,
            totalSubCount: subj.subSubjects.length,
            configuredMax: subTotalConfiguredMax
          };
        }
      } else {
        var directRaw = items[subj.id];
        if (isValidNum(directRaw)) {
          var dNum = round2(Number(directRaw));
          totalScore += dNum;
          totalMax += effectiveMax;
          enteredSubjectCount += 1;
          enteredLeafCount += 1;
          subjectResults[subj.id] = {
            score: dNum,
            max: effectiveMax,
            enteredMax: effectiveMax,
            subValues: {}
          };
        } else {
          subjectResults[subj.id] = {
            score: null,
            max: effectiveMax,
            enteredMax: effectiveMax,
            subValues: {}
          };
        }
      }
    });

    var average = enteredLeafCount > 0 && totalMax > 0
      ? round2((totalScore / totalMax) * 10)
      : null;

    return {
      subjectResults: subjectResults,
      totalScore: enteredLeafCount > 0 ? round2(totalScore) : null,
      totalMax: totalMax,
      average: average,
      enteredSubjectCount: enteredSubjectCount,
      enteredLeafCount: enteredLeafCount,
      absPerm: record ? (Number(record.absPerm) || 0) : 0,
      absNoPerm: record ? (Number(record.absNoPerm) || 0) : 0,
      note: record ? (record.note || '') : ''
    };
  }

  function evaluateSemesterForStudent(studentScoresByPeriod, semesterNum, subjects, gradingConfig) {
    var periods = (gradingConfig && gradingConfig.periods) || [];
    var monthPeriods = periods.filter(function (p) {
      return p.type === 'month' && Number(p.semester) === Number(semesterNum);
    });
    var examPeriod = periods.find(function (p) {
      return p.type === 'exam' && Number(p.semester) === Number(semesterNum);
    });

    var monthAverages = [];
    var absPerm = 0;
    var absNoPerm = 0;
    var perSubjectMonthScores = {};

    (subjects || []).forEach(function (subj) {
      perSubjectMonthScores[subj.id] = [];
    });

    monthPeriods.forEach(function (mp) {
      var res = evaluatePeriodForStudent(studentScoresByPeriod, mp.id, subjects);
      absPerm += res.absPerm;
      absNoPerm += res.absNoPerm;
      if (res.average !== null) {
        monthAverages.push(res.average);
      }
      (subjects || []).forEach(function (subj) {
        var sr = res.subjectResults[subj.id];
        if (sr && sr.score !== null) {
          perSubjectMonthScores[subj.id].push(sr.score);
        }
      });
    });

    var monthlyAvg = monthAverages.length > 0
      ? round2(monthAverages.reduce(function (a, b) { return a + b; }, 0) / monthAverages.length)
      : null;

    var examRes = examPeriod
      ? evaluatePeriodForStudent(studentScoresByPeriod, examPeriod.id, subjects)
      : null;

    if (examRes) {
      absPerm += examRes.absPerm;
      absNoPerm += examRes.absNoPerm;
    }

    var examAvg = examRes ? examRes.average : null;
    var formula = (gradingConfig && gradingConfig.semesterFormula) || 'moeys_half';

    var semAverage = null;
    if (formula === 'monthly_only') {
      semAverage = monthlyAvg !== null ? monthlyAvg : examAvg;
    } else {
      if (monthlyAvg !== null && examAvg !== null) {
        semAverage = round2((monthlyAvg + examAvg) / 2);
      } else if (monthlyAvg !== null) {
        semAverage = monthlyAvg;
      } else if (examAvg !== null) {
        semAverage = examAvg;
      }
    }

    var subjectAverages = {};
    var semTotalScore = 0;
    var hasSemSubScore = false;
    (subjects || []).forEach(function (subj) {
      var mArr = perSubjectMonthScores[subj.id];
      var mSubAvg = mArr.length > 0
        ? round2(mArr.reduce(function (a, b) { return a + b; }, 0) / mArr.length)
        : null;
      var exSubScore = examRes && examRes.subjectResults[subj.id]
        ? examRes.subjectResults[subj.id].score
        : null;

      var subSemVal = null;
      if (formula === 'monthly_only') {
        subSemVal = mSubAvg !== null ? mSubAvg : exSubScore;
      } else {
        if (mSubAvg !== null && exSubScore !== null) {
          subSemVal = round2((mSubAvg + exSubScore) / 2);
        } else if (mSubAvg !== null) {
          subSemVal = mSubAvg;
        } else if (exSubScore !== null) {
          subSemVal = exSubScore;
        }
      }
      if (subSemVal !== null) {
        semTotalScore += subSemVal;
        hasSemSubScore = true;
      }
      subjectAverages[subj.id] = {
        monthlyAvg: mSubAvg,
        examScore: exSubScore,
        semesterScore: subSemVal,
        max: getSubjectEffectiveMax(subj)
      };
    });

    return {
      monthlyAvg: monthlyAvg,
      examAvg: examAvg,
      totalScore: hasSemSubScore ? round2(semTotalScore) : null,
      average: semAverage,
      monthsCount: monthAverages.length,
      hasExam: examAvg !== null,
      absPerm: absPerm,
      absNoPerm: absNoPerm,
      subjectAverages: subjectAverages
    };
  }

  function evaluateAnnualForStudent(studentScoresByPeriod, subjects, gradingConfig) {
    var sem1 = evaluateSemesterForStudent(studentScoresByPeriod, 1, subjects, gradingConfig);
    var sem2 = evaluateSemesterForStudent(studentScoresByPeriod, 2, subjects, gradingConfig);

    var annualAvg = null;
    var complete = false;
    if (sem1.average !== null && sem2.average !== null) {
      annualAvg = round2((sem1.average + sem2.average) / 2);
      complete = true;
    } else if (sem1.average !== null) {
      annualAvg = sem1.average;
    } else if (sem2.average !== null) {
      annualAvg = sem2.average;
    }

    var subjectAnnual = {};
    var annTotalScore = 0;
    var hasAnnSubScore = false;
    (subjects || []).forEach(function (subj) {
      var s1 = sem1.subjectAverages[subj.id] ? sem1.subjectAverages[subj.id].semesterScore : null;
      var s2 = sem2.subjectAverages[subj.id] ? sem2.subjectAverages[subj.id].semesterScore : null;
      var val = null;
      if (s1 !== null && s2 !== null) val = round2((s1 + s2) / 2);
      else if (s1 !== null) val = s1;
      else if (s2 !== null) val = s2;
      if (val !== null) {
        annTotalScore += val;
        hasAnnSubScore = true;
      }
      subjectAnnual[subj.id] = {
        sem1: s1,
        sem2: s2,
        annual: val,
        max: getSubjectEffectiveMax(subj)
      };
    });

    return {
      sem1: sem1,
      sem2: sem2,
      totalScore: hasAnnSubScore ? round2(annTotalScore) : null,
      average: annualAvg,
      complete: complete,
      absPerm: sem1.absPerm + sem2.absPerm,
      absNoPerm: sem1.absNoPerm + sem2.absNoPerm,
      subjectAnnual: subjectAnnual
    };
  }

  function getMention(avg, gradingConfig) {
    if (avg === null || avg === undefined || isNaN(avg)) {
      return { label: '—', status: '—', passed: null, badgeClass: 'badge-neutral', band: null };
    }
    var excellent = Number((gradingConfig && gradingConfig.excellentThreshold) || 9.5);
    var good = Number((gradingConfig && gradingConfig.goodThreshold) || 8.0);
    var fair = Number((gradingConfig && gradingConfig.fairThreshold) || 6.5);
    var pass = Number((gradingConfig && gradingConfig.passThreshold) || 5.0);

    if (avg >= excellent) {
      return { label: 'ល្អប្រសើរ', status: 'ជាប់', passed: true, badgeClass: 'badge-good', band: 'excellent' };
    }
    if (avg >= good) {
      return { label: 'ល្អ', status: 'ជាប់', passed: true, badgeClass: 'badge-good', band: 'good' };
    }
    if (avg >= fair) {
      return { label: 'ល្អបង្គួរ', status: 'ជាប់', passed: true, badgeClass: 'badge-fair', band: 'fair' };
    }
    if (avg >= pass) {
      return { label: 'មធ្យម', status: 'ជាប់', passed: true, badgeClass: 'badge-pass', band: 'pass' };
    }
    return { label: 'ខ្សោយ', status: 'ធ្លាក់', passed: false, badgeClass: 'badge-fail', band: 'fail' };
  }

  function assignRanks(rows, getMetricFn) {
    var sortable = rows
      .map(function (row, idx) {
        return { idx: idx, metric: getMetricFn(row) };
      })
      .filter(function (item) {
        return item.metric !== null && item.metric !== undefined && !isNaN(item.metric);
      })
      .sort(function (a, b) {
        return b.metric - a.metric;
      });

    var ranks = new Array(rows.length).fill(null);
    var currentRank = 0;
    var lastMetric = null;

    sortable.forEach(function (item, pos) {
      if (lastMetric === null || Math.abs(item.metric - lastMetric) > 0.0001) {
        currentRank = pos + 1;
        lastMetric = item.metric;
      }
      ranks[item.idx] = currentRank;
    });

    rows.forEach(function (row, idx) {
      row.rank = ranks[idx];
    });
    return rows;
  }

  function buildClassRanking(yearObj, classId, mode, gradingConfig) {
    var students = (yearObj.students || [])
      .filter(function (s) { return s.classId === classId; })
      .slice()
      .sort(function (a, b) {
        return String(a.code || '').localeCompare(String(b.code || ''), 'km');
      });

    var subjects = getSubjectsForClass(yearObj, classId);
    var rows = students.map(function (stu) {
      var stuScores = (yearObj.scores && yearObj.scores[stu.id]) || {};
      var evalRes;
      var avg = null;
      var absPerm = 0;
      var absNoPerm = 0;

      if (mode === 'sem1') {
        evalRes = evaluateSemesterForStudent(stuScores, 1, subjects, gradingConfig);
        avg = evalRes.average;
        absPerm = evalRes.absPerm;
        absNoPerm = evalRes.absNoPerm;
      } else if (mode === 'sem2') {
        evalRes = evaluateSemesterForStudent(stuScores, 2, subjects, gradingConfig);
        avg = evalRes.average;
        absPerm = evalRes.absPerm;
        absNoPerm = evalRes.absNoPerm;
      } else if (mode === 'annual') {
        evalRes = evaluateAnnualForStudent(stuScores, subjects, gradingConfig);
        avg = evalRes.average;
        absPerm = evalRes.absPerm;
        absNoPerm = evalRes.absNoPerm;
      } else {
        evalRes = evaluatePeriodForStudent(stuScores, mode, subjects);
        avg = evalRes.average;
        absPerm = evalRes.absPerm;
        absNoPerm = evalRes.absNoPerm;
      }

      return {
        student: stu,
        eval: evalRes,
        average: avg,
        absPerm: absPerm,
        absNoPerm: absNoPerm,
        mention: getMention(avg, gradingConfig),
        rank: null
      };
    });

    assignRanks(rows, function (r) { return r.average; });

    // Summary stats
    var total = rows.length;
    var femaleTotal = rows.filter(function (r) { return r.student.gender === 'F'; }).length;
    var graded = rows.filter(function (r) { return r.average !== null; });
    var passed = graded.filter(function (r) { return r.mention.passed === true; });
    var passedFemale = passed.filter(function (r) { return r.student.gender === 'F'; }).length;
    var failed = graded.filter(function (r) { return r.mention.passed === false; });
    var failedFemale = failed.filter(function (r) { return r.student.gender === 'F'; }).length;

    var pass = Number((gradingConfig && gradingConfig.passThreshold) || 5.0);
    var fair = Number((gradingConfig && gradingConfig.fairThreshold) || 6.5);
    var good = Number((gradingConfig && gradingConfig.goodThreshold) || 8.0);
    var excellent = Number((gradingConfig && gradingConfig.excellentThreshold) || 9.5);
    var denom = graded.length;

    function countBand(bandKey, rangeLabel, title) {
      var list = graded.filter(function (r) { return r.mention.band === bandKey; });
      var fem = list.filter(function (r) { return r.student.gender === 'F'; }).length;
      return {
        key: bandKey,
        rangeLabel: rangeLabel,
        title: title,
        count: list.length,
        female: fem,
        pct: denom > 0 ? round2((list.length / denom) * 100) : 0
      };
    }

    var bands = [
      countBand('pass', pass.toFixed(2) + ' - ' + (fair - 0.01).toFixed(2), 'មធ្យម'),
      countBand('fair', fair.toFixed(2) + ' - ' + (good - 0.01).toFixed(2), 'ល្អបង្គួរ'),
      countBand('good', good.toFixed(2) + ' - ' + (excellent - 0.01).toFixed(2), 'ល្អ'),
      countBand('excellent', excellent.toFixed(2) + ' - 10.00', 'ល្អប្រសើរ')
    ];

    var gradeSpecs = [
      { key: 'A', rangeLabel: '9.00 - 10.00', title: 'ល្អប្រសើរ' },
      { key: 'B', rangeLabel: '8.00 - 8.99', title: 'ល្អណាស់' },
      { key: 'C', rangeLabel: '7.00 - 7.99', title: 'ល្អ' },
      { key: 'D', rangeLabel: '6.00 - 6.99', title: 'ល្អបង្គួរ' },
      { key: 'E', rangeLabel: '5.00 - 5.99', title: 'មធ្យម' },
      { key: 'F', rangeLabel: '< 5.00', title: 'ខ្សោយ' }
    ];
    var gradeStats = gradeSpecs.map(function (gs) {
      var list = graded.filter(function (r) { return getLetterGrade(r.average, 10).key === gs.key; });
      var fem = list.filter(function (r) { return r.student.gender === 'F'; }).length;
      return {
        key: gs.key,
        rangeLabel: gs.rangeLabel,
        title: gs.title,
        count: list.length,
        female: fem,
        pct: denom > 0 ? round2((list.length / denom) * 100) : 0
      };
    });

    return {
      subjects: subjects,
      rows: rows,
      stats: {
        total: total,
        femaleTotal: femaleTotal,
        gradedCount: graded.length,
        passedCount: passed.length,
        passedFemale: passedFemale,
        failedCount: failed.length,
        failedFemale: failedFemale,
        passRate: graded.length > 0 ? round2((passed.length / graded.length) * 100) : 0,
        bands: bands,
        gradeStats: gradeStats
      }
    };
  }

  function getLetterGrade(score, maxScore) {
    if (score === null || score === undefined || isNaN(score)) {
      return { letter: '—', key: 'none' };
    }
    var max = Number(maxScore) || 10;
    var pct = (Number(score) / max) * 100;
    if (pct >= 90) return { letter: 'A', key: 'A' };
    if (pct >= 80) return { letter: 'B', key: 'B' };
    if (pct >= 70) return { letter: 'C', key: 'C' };
    if (pct >= 60) return { letter: 'D', key: 'D' };
    if (pct >= 50) return { letter: 'E', key: 'E' };
    return { letter: 'F', key: 'F' };
  }

  global.SchoolApp = global.SchoolApp || {};
  global.SchoolApp.Calc = {
    round2: round2,
    fmt: fmt,
    getSubjectsForClass: getSubjectsForClass,
    getLeafList: getLeafList,
    getSubjectEffectiveMax: getSubjectEffectiveMax,
    evaluatePeriodForStudent: evaluatePeriodForStudent,
    evaluateSemesterForStudent: evaluateSemesterForStudent,
    evaluateAnnualForStudent: evaluateAnnualForStudent,
    getMention: getMention,
    getLetterGrade: getLetterGrade,
    assignRanks: assignRanks,
    buildClassRanking: buildClassRanking
  };
})(window);
