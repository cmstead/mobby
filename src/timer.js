window.timerDisplay.onState(({ time, driver, navigator }) => {
  document.querySelector("#time").textContent = time;
  document.querySelector("#driver").textContent = driver;
  document.querySelector("#navigator").textContent = navigator;
});

document.addEventListener("mouseenter", () => window.timerDisplay.hover());
