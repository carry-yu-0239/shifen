# 最小课包

一个文件一轮，UTF-8 标准 JSON，放 src/output/ 的任意子目录。完整例子直接看 src/demo/algo.json、ai.json、web.json、db.json。
```json
{
 "id":"db-01","subject":"db","order":1,"title":"统计人数","minutes":4,
 "source":"通用诊断 · 自拟题",
 "cards":[
  {"id":"a","type":"lesson","point":"计数","title":"空值也算吗","body":"COUNT(*) 数行，COUNT(x) 只数 x 非空的行。"},
  {"id":"b","type":"blank","point":"计数","title":"算一算","body":"三行 x 分别是 0、NULL、3，COUNT(x) 为多少？","answer":[["2","二"]],"explain":"0 也算，只有 NULL 被跳过。"}
 ]
}
```
课包 id 全局唯一，卡片 id 课内唯一，用英数、下划线、短横线。subject 对应配置 id。每张都要 id、type、point、title、body。可加 heading 长标题、tip 要点、hint 提示、source 更精确出处。练习都要 explain 解析。

|type|附加字段|
|---|---|
|lesson|无需答案。可用 steps 数组，每步有 text，可加 cells 数组与从零起的 lo、hi、at 高亮，参考 algo|
|single|options 字符串数组，answer 为从零起的下标|
|multi|同上，answer 为下标数组，不限顺序|
|blank|answer 外层按空排列，内层为该空接受的字符串。忽略首尾空白，保留大小写。数学等价式用主观题|
|short、draw、code|answer 为 Markdown 参考解，rubric 为评分点字符串数组。代码可加 language、starter，language 为 HTML 时有静态预览|

正文支持 Markdown 表格、列表、代码围栏、行内 $...$、独立 $$...$$。JSON 中反斜杠双写，换行用转义。媒体放 ass/，卡片增加 `"media":[{"kind":"image","src":"ass/tree.png","caption":"示意图"}]`，kind 也可为 audio 或 video。使用常用浏览器格式，不写外部脚本。执行 node study.mjs build 校验并生成双击版。
