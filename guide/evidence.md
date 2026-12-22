# 材料与考情

运行 node study.mjs scan。按实际材料分科，保留材料相对路径。可选 Python 3.8+ 辅助预览命令为 `python tools/read.py "materials/courseware/讲义.pptx" 1 8`。PDF 依赖 pdftotext，PPTX 按 slide 文件编号，DOCX 每 40 段、文本每 40 行一组。图表、公式、批注、扫描页、幻灯片顺序要对照原件。不会读的明确标注，不编页码。

在 config.json 原科目对象上补字段，保留其他科目。例如以下是假设口径。
```json
{
 "id":"web","name":"Web 前端","examDate":null,
 "claims":[{"text":"只考实战","source":"学生转述老师原话","status":"已确认","date":null}],
 "targets":[{"point":"两端对齐","forms":["code"],"priority":"高","source":"假设样卷第 1 题"}]
}
```
point 与卡片严格同名。forms 只列实际考法，未知填 []。新增科目也可用此格式。口径冲突时优先本次明确范围和最新勘误，区分往年卷与当前考试，保留冲突证据，只追问影响选题的分歧。

在 study/INDEX.md 链接每科 study/<id>.md。按下列结构增量维护。
- 已读文件、版本、页码或题号、未读区间、识别障碍。
- 题型、分值、时间预算、允许工具、排除范围、证据等级。
- 每题的考点、题干信号、评分步骤、易错、对应课包与变式。去重后计频，注明分母，不能把重复印刷的题当成多次考查。
- 先修关系、优先级理由、尚未练到的边界和下一次复测。每轮查 coverage.md 并补充人工判断。
