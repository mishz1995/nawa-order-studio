/** فحص قراءة فقط بعد النشر، دون إنشاء متاجر أو طلبات. */
async function checkDeployment(base, expected, request = fetch, attempts = 60) {
  const url = new URL(base);
  if (
    url.protocol !== "https:" &&
    !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
  )
    throw new Error("Deployment URL must use HTTPS");
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = await request(new URL("/readyz", url), {
        signal: AbortSignal.timeout(10000),
        redirect: "error",
        cache: "no-store",
      });
      const result = await response.json();
      if (response.ok && result.ready && (!expected || result.version === expected)) {
        const page = await request(new URL("/", url), {
          signal: AbortSignal.timeout(10000),
          redirect: "error",
        });
        if (page.ok && (await page.text()).includes("/scripts/app.js")) return true;
      }
    } catch {}
    if (attempt + 1 < attempts) await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  throw new Error("Deployment did not become ready with the expected version");
}
if (require.main === module) {
  const attempts = Number(process.env.CHECK_ATTEMPTS || 60);
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 60) process.exit(1);
  checkDeployment(process.env.DEPLOYMENT_URL, process.env.EXPECTED_COMMIT, fetch, attempts)
    .then(() => console.log("Deployment ready."))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
module.exports = { checkDeployment };
