const express = require("express");
const bodyParser = require("body-parser");
const session = require("express-session");
const sqlite3 = require("sqlite3").verbose();
const fs = require("fs");
const path = require("path");

const app = express();

const PORT = process.env.PORT || 3000;

app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

app.use(express.static("public"));

app.use(
      session({
            secret: "sistecsecret",
            resave: false,
            saveUninitialized: true,
      })
);

const db = new sqlite3.Database("./data/database.db");

db.serialize(() => {
      db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT,
      password TEXT
    )
  `);

      db.run(`
    CREATE TABLE IF NOT EXISTS records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temperature TEXT,
      humidity TEXT,
      date TEXT,
      time TEXT
    )
  `);
});

function getIndianDateTime() {
      const now = new Date();

      const date = now.toLocaleDateString("en-GB", {
            timeZone: "Asia/Kolkata",
      });

      const time = now.toLocaleTimeString("en-US", {
            timeZone: "Asia/Kolkata",
      });

      return { date, time };
}

app.post("/register", (req, res) => {
      const { name, email, password } = req.body;

      db.run(
            `INSERT INTO users(name,email,password) VALUES(?,?,?)`,
            [name, email, password],
            (err) => {
                  if (err) {
                        return res.send("Registration Failed");
                  }

                  res.redirect("/index.html");
            }
      );
});

app.post("/login", (req, res) => {
      const { email, password } = req.body;

      db.get(
            `SELECT * FROM users WHERE email=? AND password=?`,
            [email, password],
            (err, row) => {
                  if (row) {
                        req.session.user = row;

                        res.redirect("/dashboard");
                  } else {
                        res.send("Invalid Email or Password");
                  }
            }
      );
});

app.get("/dashboard", (req, res) => {
      if (!req.session.user) {
            return res.redirect("/index.html");
      }

      db.all(`SELECT * FROM records ORDER BY id DESC`, (err, rows) => {
            let latest = {
                  temperature: "0",
                  humidity: "0",
                  date: "",
                  time: "",
            };

            if (rows.length > 0) {
                  latest = rows[0];
            }

            let tableRows = "";

            rows.forEach((r, index) => {
                  tableRows += `
      <tr class="border">
        <td class="p-2">${index + 1}</td>
        <td class="p-2">${r.temperature} °C</td>
        <td class="p-2">${r.humidity} %</td>
        <td class="p-2">${r.time}</td>
        <td class="p-2">${r.date}</td>
        <td class="p-2">
          <a href="/delete/${r.id}" class="bg-red-500 text-white px-3 py-1 rounded">
            Delete
          </a>
        </td>
      </tr>
      `;
            });

            const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Dashboard</title>
      <script src="https://cdn.tailwindcss.com"></script>
    </head>
    <body class="bg-gray-100">

      <nav class="bg-blue-600 text-white p-4 flex justify-between">
        <h1 class="text-xl font-bold">
          SISTec IoT Application 2026
        </h1>

        <h2>
          Welcome, ${req.session.user.name}
        </h2>
      </nav>

      <div class="p-5">

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">

          <div class="bg-white p-5 rounded shadow">
            <h2 class="text-2xl font-bold mb-3">
              Temperature
            </h2>

            <h1 class="text-5xl font-bold text-red-500">
              ${latest.temperature} °C
            </h1>

            <p class="mt-4">
              ${latest.date} | ${latest.time}
            </p>
          </div>

          <div class="bg-white p-5 rounded shadow">
            <h2 class="text-2xl font-bold mb-3">
              Humidity
            </h2>

            <h1 class="text-5xl font-bold text-blue-500">
              ${latest.humidity} %
            </h1>

            <p class="mt-4">
              ${latest.date} | ${latest.time}
            </p>
          </div>

        </div>

        <div class="bg-white p-5 rounded shadow mt-8">

          <h2 class="text-2xl font-bold mb-4">
            LCD Text
          </h2>

          <form action="/save-lcd" method="POST">

            <input
              type="text"
              name="lcdtext"
              maxlength="16"
              required
              class="border p-3 w-full"
              placeholder="Enter LCD Text"
            >

            <button
              class="bg-green-500 text-white px-5 py-2 rounded mt-4"
            >
              Submit
            </button>

          </form>

        </div>

        <div class="bg-white p-5 rounded shadow mt-8 overflow-auto">

          <h2 class="text-2xl font-bold mb-4">
            All Records
          </h2>

          <table class="w-full border">

            <tr class="bg-gray-200">
              <th class="p-2">#</th>
              <th class="p-2">Temperature</th>
              <th class="p-2">Humidity</th>
              <th class="p-2">Time</th>
              <th class="p-2">Date</th>
              <th class="p-2">Action</th>
            </tr>

            ${tableRows}

          </table>

        </div>

      </div>

    </body>
    </html>
    `;

            res.send(html);
      });
});

app.post("/save-lcd", (req, res) => {
      const text = req.body.lcdtext;

      fs.writeFileSync("./data/lcd.txt", text);

      res.redirect("/dashboard");
});

app.get("/api/get-lcd", (req, res) => {
      try {
            const text = fs.readFileSync("./data/lcd.txt", "utf8");

            res.send(text);
      } catch {
            res.send("NO TEXT");
      }
});

app.get("/api/save-data", (req, res) => {
      const temperature = req.query.temperature;
      const humidity = req.query.humidity;

      const { date, time } = getIndianDateTime();

      db.run(
            `INSERT INTO records(temperature,humidity,date,time)
     VALUES(?,?,?,?)`,
            [temperature, humidity, date, time]
      );

      res.send("DATA SAVED");
});

app.get("/delete/:id", (req, res) => {
      const id = req.params.id;

      db.run(`DELETE FROM records WHERE id=?`, [id]);

      res.redirect("/dashboard");
});

app.listen(PORT, () => {
      console.log("Server Running");
});