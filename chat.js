// public/chat.js
const chatEl = document.getElementById("chat");
const inputEl = document.getElementById("inp");
const sendBtn = document.getElementById("send");

function append(text, who="bot") {
  const d = document.createElement("div");
  d.className = "msg " + (who === "user" ? "user" : "bot");
  d.textContent = text;
  chatEl.appendChild(d);
  chatEl.scrollTop = chatEl.scrollHeight;
}

async function sendMessage() {
  const message = inputEl.value.trim();
  if (!message) return;
  append(message, "user");
  inputEl.value = "";
  append("…", "bot");
  // remove the temporary "…" after response updated
  const placeholder = chatEl.querySelector(".msg.bot:last-child");

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message })
    });
    const data = await res.json();
    if (!res.ok) {
      placeholder.textContent = "Error: " + (data?.error || res.statusText);
      return;
    }
    placeholder.textContent = data.reply || "No reply";
  } catch (err) {
    placeholder.textContent = "Network error";
    console.error(err);
  }
}


const startBtn = document.getElementById("start-btn");
if (startBtn) {
  startBtn.addEventListener("click", () => {
    window.location.href = "chat.html";
  });
}
sendBtn.addEventListener("click", sendMessage);
inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();  // stop default Enter behavior
    sendMessage();
  }
});

