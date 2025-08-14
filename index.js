require("dotenv").config();
const express = require("express");
const app = express();
const cors = require("cors");

app.use(cors());
app.use(express.static("public"));
app.get("/", (req, res) => {
  res.sendFile(__dirname + "/views/index.html");
});

const mongoose = require("mongoose");
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});
const bodyParser = require("body-parser");
app.use(bodyParser.urlencoded({ extended: false }));

// ======= SCHEMA and MODEL ==========
const userSchema = new mongoose.Schema({
  username: { type: String, required: true },
});
const User = mongoose.model("User", userSchema);

const exerciseSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  description: { type: String, required: true },
  duration: { type: Number, required: true },
  date: Date,
});

const Exercise = mongoose.model("Exercise", exerciseSchema);

// ===================================

app.post("/api/users/", async function (req, res) {
  try {
    let username = req.body.username;
    let newUser = new User({ username: username });
    const savedUser = await newUser.save();
    res.json({
      username: savedUser.username,
      _id: savedUser._id,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "Gagal menyimpan user" });
  }
});

app.get("/api/users/:_id/logs", async function (req, res) {
  try {
    // 1. Ambil semua parameter yang dibutuhkan
    const { from, to, limit } = req.query;
    const userId = req.params._id;

    // 2. Cari pengguna berdasarkan ID
    const user = await User.findById(userId);
    if (!user) {
      return res.json({ error: "Pengguna tidak ditemukan" });
    }

    // 3. Bangun objek kueri pencarian latihan secara dinamis
    let dateFilter = {};
    if (from) {
      dateFilter.$gte = new Date(from);
    }
    if (to) {
      dateFilter.$lte = new Date(to);
    }

    let queryObj = { userId: userId };
    // Tambahkan filter tanggal hanya jika 'from' atau 'to' ada
    if (from || to) {
      queryObj.date = dateFilter;
    }

    // 4. Bangun kueri Mongoose dengan filter dan limit
    let query = Exercise.find(queryObj).select("description duration date");

    if (limit) {
      query = query.limit(parseInt(limit));
    }

    // 5. Eksekusi kueri untuk mendapatkan data latihan
    const exercises = await query;

    // 6. Format log dan kirim respons akhir
    const log = exercises.map((ex) => ({
      description: ex.description,
      duration: ex.duration,
      date: ex.date.toDateString(),
    }));

    res.json({
      username: user.username,
      _id: user._id,
      count: exercises.length,
      log: log,
    });
  } catch (err) {
    // Tangkap semua jenis error (ID tidak valid, masalah database, dll)
    console.error(err);
    res.status(500).json({ error: "Terjadi kesalahan pada server" });
  }
});

/* Waiting:7. You can POST to /api/users/:_id/exercises with form data description, duration, and optionally date. If no date is supplied, the current date will be used.
Waiting:8. The response returned from POST /api/users/:_id/exercises will be the user object with the exercise fields added.
*/


app.post("/api/users/:_id/exercises", async function(req, res){
  try{
    const userId = req.params._id;
    let { description, duration, date } = req.body;
    if (!description || !duration) {
      return res.json({ error: "Description and duration are required" });
    }
    if (!date) {
      date = new Date();
    }
    else {
      date = new Date(date);
    }
    const user = await User.findById(userId);
    if (!user) {
      return res.json({ error: "User not found" });
    }
    const newExercise = new Exercise({
      userId: userId,
      description: description,
      duration: duration,
      date: date
    });
    const savedExercise = await newExercise.save();
    res.json({
      _id: user._id,
      username: user.username,
      description: savedExercise.description,
      duration: savedExercise.duration,
      date: savedExercise.date.toDateString() 
    });
  }
  catch(err){
    console.log(err);
    res.status(500).json({ error: "Terjadi kesalahan pada server" });
  }
  
});

app.get("/api/users", async function(req, res){
  try{
    const users = await User.find({});
    res.json(users);
  }
  catch(err){
    console.log(err);
    res.status(500).json({ error: "Terjadi kesalahan pada server" });
  }
});



const listener = app.listen(process.env.PORT || 3000, () => {
  console.log("Your app is listening on port " + listener.address().port);
});
