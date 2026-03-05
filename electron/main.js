const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const fs   = require("fs");

function getDataPath() {
  return path.join(app.getPath("userData"), "wardrobe-data.json");
}

ipcMain.handle("load-data", () => {
  try {
    const raw = fs.readFileSync(getDataPath(), "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
});

ipcMain.handle("save-data", (_event, data) => {
  try {
    fs.writeFileSync(getDataPath(), JSON.stringify(data), "utf8");
    return true;
  } catch (e) {
    console.error("Failed to save:", e);
    return false;
  }
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 800,
    minHeight: 600,
    titleBarStyle: "hiddenInset",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  const indexPath = path.join(app.getAppPath(), "dist", "index.html");
  console.log("Loading:", indexPath);
  console.log("Exists:", fs.existsSync(indexPath));
  
  win.loadFile(indexPath);
  // win.webContents.openDevTools();
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
