// تشغيل محلي: node index.js  (على Vercel يُستخدم app.js عبر /api/index.js)
const app = require("./app");
const { connectDB } = app;

connectDB()
  .then(function () {
    console.log("MongoDB connected");
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, function () {
      console.log("Server running on port " + PORT);
    });
  })
  .catch(function (error) {
    console.log("Connection error:", error.message);
  });
