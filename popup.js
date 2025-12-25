// Populate saved lists on load
document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['followers', 'following'], (result) => {
    if (result.followers) {
      document.getElementById('followerList').value = result.followers.join('\n');
    }
    if (result.following) {
      document.getElementById('followingList').value = result.following.join('\n');
    }
  });
});

// Scroll & extract with boost (unchanged)
async function scrollAndExtractWithBoost() {
  const sleep = ms => new Promise(res => setTimeout(res, ms));
  const modal = document.querySelector('[role="dialog"]');
  if (!modal) return [];
  const scrollBox = modal.querySelector('div[style*="overflow-y"]') ||
                    [...modal.querySelectorAll('div')].find(d => d.scrollHeight > d.clientHeight + 100);
  if (!scrollBox) return [];

  let previousCount = 0, stableTries = 0;
  for (let i = 0; i < 60; i++) {
    const links = modal.querySelectorAll('a[href^="/"][role="link"]');
    if (links.length === previousCount) {
      stableTries++;
      if (stableTries >= 5) break;
    } else {
      stableTries = 0;
      previousCount = links.length;
    }
    const lastLink = links[links.length - 1];
    if (lastLink) {
      lastLink.scrollIntoView({ behavior: "auto", block: "end" });
      scrollBox.scrollTop += 300;
    }
    await sleep(800);
  }

  const anchors = modal.querySelectorAll('a[href^="/"][role="link"]');
  return Array.from(anchors)
    .map(a => a.getAttribute('href').split('/')[1])
    .filter(u => /^[a-zA-Z0-9._]+$/.test(u))
    .filter((u, i, arr) => arr.indexOf(u) === i);
}

// Save logic
function injectAndSave(target) {
  const loading = document.getElementById('output');
  loading.textContent = '';
  chrome.tabs.query({active: true, currentWindow: true}, ([tab]) => {
    chrome.scripting.executeScript({ target: {tabId: tab.id}, func: scrollAndExtractWithBoost }, (results) => {
      const usernames = results[0].result;
      chrome.storage.local.set({ [target]: usernames }, () => {
        const ta = document.getElementById(target === 'followers' ? 'followerList' : 'followingList');
        ta.value = usernames.join('\n');
        loading.textContent = `Saved ${usernames.length} ${target}.`;
      });
    });
  });
}

document.getElementById('saveFollowers').onclick = () => injectAndSave('followers');
document.getElementById('saveFollowing').onclick = () => injectAndSave('following');

// Compare logic: compare the two textareas
document.getElementById('compareFollowers').onclick = () => {
  const output = document.getElementById('output');
  const followers = document.getElementById('followerList').value
    .split('\n').map(s => s.trim()).filter(s => s);
  const following = document.getElementById('followingList').value
    .split('\n').map(s => s.trim()).filter(s => s);
  const notFollowingBack = following.filter(u => !followers.includes(u));
  output.textContent = `Not following you back:\n${notFollowingBack.join('\n') || 'None'}`;
};
