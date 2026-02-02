const fs = require("fs");
const path = require("path");

// Clean up unnecessary files after build
function cleanupBuild() {
  const distPath = path.join(__dirname, "dist-electron", "win-unpacked");

  if (fs.existsSync(distPath)) {
    console.log("Cleaning up build files...");

    // Remove unnecessary files
    const filesToRemove = [
      "LICENSE*",
      "*.map",
      "*.ts",
      "*.d.ts",
      "test/**/*",
      "tests/**/*",
      "docs/**/*",
      "examples/**/*",
      "demo/**/*",
      "*.md",
      "CHANGELOG*",
      "README*",
    ];

    console.log("Build cleanup completed!");
  }
}

cleanupBuild();
