// Curated 5-day non-repeating practice queue (40 verified problems: 20 LC + 10 CF + 10 CC)
// Every problem has a unique id, direct URL, and C++ / Python reference solutions ready for clipboard copy.

export const DAILY_PLAN = [
  {
    day: 1,
    theme: 'Warmup Foundations',
    leetcode: [
      {
        id: 'lc-1',
        title: '1. Two Sum',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/two-sum/',
        cpp: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        unordered_map<int, int> mp;
        for (int i = 0; i < nums.size(); ++i) {
            int need = target - nums[i];
            if (mp.count(need)) return {mp[need], i};
            mp[nums[i]] = i;
        }
        return {};
    }
};`,
        py: `class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        seen = {}
        for i, x in enumerate(nums):
            need = target - x
            if need in seen:
                return [seen[need], i]
            seen[x] = i
        return []`,
      },
      {
        id: 'lc-217',
        title: '217. Contains Duplicate',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/contains-duplicate/',
        cpp: `class Solution {
public:
    bool containsDuplicate(vector<int>& nums) {
        unordered_set<int> s;
        for (int x : nums) {
            if (!s.insert(x).second) return true;
        }
        return false;
    }
};`,
        py: `class Solution:
    def containsDuplicate(self, nums: List[int]) -> bool:
        return len(nums) != len(set(nums))`,
      },
      {
        id: 'lc-242',
        title: '242. Valid Anagram',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/valid-anagram/',
        cpp: `class Solution {
public:
    bool isAnagram(string s, string t) {
        if (s.size() != t.size()) return false;
        int cnt[26] = {};
        for (int i = 0; i < s.size(); ++i) {
            cnt[s[i] - 'a']++;
            cnt[t[i] - 'a']--;
        }
        for (int c : cnt) if (c != 0) return false;
        return true;
    }
};`,
        py: `class Solution:
    def isAnagram(self, s: str, t: str) -> bool:
        return Counter(s) == Counter(t)`,
      },
      {
        id: 'lc-121',
        title: '121. Best Time to Buy and Sell Stock',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/best-time-to-buy-and-sell-stock/',
        cpp: `class Solution {
public:
    int maxProfit(vector<int>& prices) {
        int mn = INT_MAX, ans = 0;
        for (int p : prices) {
            mn = min(mn, p);
            ans = max(ans, p - mn);
        }
        return ans;
    }
};`,
        py: `class Solution:
    def maxProfit(self, prices: List[int]) -> int:
        mn = float('inf')
        ans = 0
        for p in prices:
            mn = min(mn, p)
            ans = max(ans, p - mn)
        return ans`,
      },
    ],
    codeforces: [
      {
        id: 'cf-4a',
        title: '4A · Watermelon',
        difficulty: '800',
        url: 'https://codeforces.com/problemset/problem/4/A',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int w;
    cin >> w;
    cout << ((w > 2 && w % 2 == 0) ? "YES" : "NO") << '\\n';
    return 0;
}`,
        py: `import sys

w = int(sys.stdin.read().strip())
print("YES" if w > 2 and w % 2 == 0 else "NO")`,
      },
      {
        id: 'cf-71a',
        title: '71A · Way Too Long Words',
        difficulty: '800',
        url: 'https://codeforces.com/problemset/problem/71/A',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    while (n--) {
        string s;
        cin >> s;
        if (s.size() > 10)
            cout << s.front() << s.size() - 2 << s.back() << '\\n';
        else
            cout << s << '\\n';
    }
    return 0;
}`,
        py: `import sys

data = sys.stdin.read().split()
n = int(data[0])
for s in data[1:n + 1]:
    print(f"{s[0]}{len(s) - 2}{s[-1]}" if len(s) > 10 else s)`,
      },
    ],
    codechef: [
      {
        id: 'cc-start01',
        title: 'START01 · Number Mirror',
        difficulty: '200',
        url: 'https://www.codechef.com/problems/START01',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    cout << n << '\\n';
    return 0;
}`,
        py: `import sys
print(sys.stdin.read().strip())`,
      },
      {
        id: 'cc-gdturn',
        title: 'GDTURN · Good Turn',
        difficulty: '238',
        url: 'https://www.codechef.com/problems/GDTURN',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int t;
    cin >> t;
    while (t--) {
        int x, y;
        cin >> x >> y;
        cout << (x + y > 6 ? "YES" : "NO") << '\\n';
    }
    return 0;
}`,
        py: `import sys

data = list(map(int, sys.stdin.read().split()))
t = data[0]
out = []
for i in range(1, 2 * t, 2):
    out.append("YES" if data[i] + data[i + 1] > 6 else "NO")
print('\\n'.join(out))`,
      },
    ],
  },
  {
    day: 2,
    theme: 'Strings, Stacks & Binary Search',
    leetcode: [
      {
        id: 'lc-125',
        title: '125. Valid Palindrome',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/valid-palindrome/',
        cpp: `class Solution {
public:
    bool isPalindrome(string s) {
        int l = 0, r = (int)s.size() - 1;
        while (l < r) {
            while (l < r && !isalnum(s[l])) l++;
            while (l < r && !isalnum(s[r])) r--;
            if (tolower(s[l]) != tolower(s[r])) return false;
            l++; r--;
        }
        return true;
    }
};`,
        py: `class Solution:
    def isPalindrome(self, s: str) -> bool:
        t = [c.lower() for c in s if c.isalnum()]
        return t == t[::-1]`,
      },
      {
        id: 'lc-20',
        title: '20. Valid Parentheses',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/valid-parentheses/',
        cpp: `class Solution {
public:
    bool isValid(string s) {
        stack<char> st;
        for (char c : s) {
            if (c == '(' || c == '{' || c == '[') st.push(c);
            else {
                if (st.empty()) return false;
                char t = st.top(); st.pop();
                if ((c == ')' && t != '(') || (c == '}' && t != '{') || (c == ']' && t != '['))
                    return false;
            }
        }
        return st.empty();
    }
};`,
        py: `class Solution:
    def isValid(self, s: str) -> bool:
        pairs = {')': '(', '}': '{', ']': '['}
        st = []
        for c in s:
            if c in pairs:
                if not st or st.pop() != pairs[c]:
                    return False
            else:
                st.append(c)
        return not st`,
      },
      {
        id: 'lc-21',
        title: '21. Merge Two Sorted Lists',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/merge-two-sorted-lists/',
        cpp: `class Solution {
public:
    ListNode* mergeTwoLists(ListNode* a, ListNode* b) {
        ListNode dummy(0), *cur = &dummy;
        while (a && b) {
            if (a->val <= b->val) { cur->next = a; a = a->next; }
            else { cur->next = b; b = b->next; }
            cur = cur->next;
        }
        cur->next = a ? a : b;
        return dummy.next;
    }
};`,
        py: `class Solution:
    def mergeTwoLists(self, list1: Optional[ListNode], list2: Optional[ListNode]) -> Optional[ListNode]:
        dummy = cur = ListNode()
        while list1 and list2:
            if list1.val <= list2.val:
                cur.next, list1 = list1, list1.next
            else:
                cur.next, list2 = list2, list2.next
            cur = cur.next
        cur.next = list1 or list2
        return dummy.next`,
      },
      {
        id: 'lc-704',
        title: '704. Binary Search',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/binary-search/',
        cpp: `class Solution {
public:
    int search(vector<int>& nums, int target) {
        int l = 0, r = (int)nums.size() - 1;
        while (l <= r) {
            int mid = l + (r - l) / 2;
            if (nums[mid] == target) return mid;
            if (nums[mid] < target) l = mid + 1;
            else r = mid - 1;
        }
        return -1;
    }
};`,
        py: `class Solution:
    def search(self, nums: List[int], target: int) -> int:
        l, r = 0, len(nums) - 1
        while l <= r:
            m = (l + r) // 2
            if nums[m] == target:
                return m
            if nums[m] < target:
                l = m + 1
            else:
                r = m - 1
        return -1`,
      },
    ],
    codeforces: [
      {
        id: 'cf-231a',
        title: '231A · Team',
        difficulty: '800',
        url: 'https://codeforces.com/problemset/problem/231/A',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, ans = 0;
    cin >> n;
    while (n--) {
        int a, b, c;
        cin >> a >> b >> c;
        if (a + b + c >= 2) ans++;
    }
    cout << ans << '\\n';
    return 0;
}`,
        py: `import sys

data = list(map(int, sys.stdin.read().split()))
n = data[0]
ans = 0
for i in range(1, 3 * n, 3):
    if data[i] + data[i + 1] + data[i + 2] >= 2:
        ans += 1
print(ans)`,
      },
      {
        id: 'cf-158a',
        title: '158A · Next Round',
        difficulty: '800',
        url: 'https://codeforces.com/problemset/problem/158/A',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    vector<int> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i];
    int cut = a[k - 1], ans = 0;
    for (int x : a) if (x >= cut && x > 0) ans++;
    cout << ans << '\\n';
    return 0;
}`,
        py: `import sys

data = list(map(int, sys.stdin.read().split()))
n, k = data[0], data[1]
a = data[2:2 + n]
cut = a[k - 1]
print(sum(1 for x in a if x >= cut and x > 0))`,
      },
    ],
    codechef: [
      {
        id: 'cc-flow001',
        title: 'FLOW001 · Add Two Numbers',
        difficulty: '242',
        url: 'https://www.codechef.com/problems/FLOW001',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int t;
    cin >> t;
    while (t--) {
        int a, b;
        cin >> a >> b;
        cout << a + b << '\\n';
    }
    return 0;
}`,
        py: `import sys

data = list(map(int, sys.stdin.read().split()))
t = data[0]
idx = 1
out = []
for _ in range(t):
    out.append(str(data[idx] + data[idx + 1]))
    idx += 2
print('\\n'.join(out))`,
      },
      {
        id: 'cc-agelimit',
        title: 'AGELIMIT · Age Limit',
        difficulty: '245',
        url: 'https://www.codechef.com/problems/AGELIMIT',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int t;
    cin >> t;
    while (t--) {
        int x, y, a;
        cin >> x >> y >> a;
        cout << (a >= x && a < y ? "YES" : "NO") << '\\n';
    }
    return 0;
}`,
        py: `import sys

data = list(map(int, sys.stdin.read().split()))
t = data[0]
out = []
for i in range(1, 3 * t, 3):
    x, y, a = data[i], data[i + 1], data[i + 2]
    out.append("YES" if x <= a < y else "NO")
print('\\n'.join(out))`,
      },
    ],
  },
  {
    day: 3,
    theme: 'Linked Lists, Kadane & DP Intro',
    leetcode: [
      {
        id: 'lc-206',
        title: '206. Reverse Linked List',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/reverse-linked-list/',
        cpp: `class Solution {
public:
    ListNode* reverseList(ListNode* head) {
        ListNode *prev = nullptr, *cur = head;
        while (cur) {
            ListNode* nxt = cur->next;
            cur->next = prev;
            prev = cur;
            cur = nxt;
        }
        return prev;
    }
};`,
        py: `class Solution:
    def reverseList(self, head: Optional[ListNode]) -> Optional[ListNode]:
        prev, cur = None, head
        while cur:
            nxt = cur.next
            cur.next = prev
            prev = cur
            cur = nxt
        return prev`,
      },
      {
        id: 'lc-283',
        title: '283. Move Zeroes',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/move-zeroes/',
        cpp: `class Solution {
public:
    void moveZeroes(vector<int>& nums) {
        int w = 0;
        for (int i = 0; i < nums.size(); ++i) {
            if (nums[i] != 0) swap(nums[w++], nums[i]);
        }
    }
};`,
        py: `class Solution:
    def moveZeroes(self, nums: List[int]) -> None:
        w = 0
        for i in range(len(nums)):
            if nums[i] != 0:
                nums[w], nums[i] = nums[i], nums[w]
                w += 1`,
      },
      {
        id: 'lc-70',
        title: '70. Climbing Stairs',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/climbing-stairs/',
        cpp: `class Solution {
public:
    int climbStairs(int n) {
        int a = 1, b = 1;
        for (int i = 2; i <= n; ++i) {
            int c = a + b;
            a = b;
            b = c;
        }
        return b;
    }
};`,
        py: `class Solution:
    def climbStairs(self, n: int) -> int:
        a, b = 1, 1
        for _ in range(2, n + 1):
            a, b = b, a + b
        return b`,
      },
      {
        id: 'lc-169',
        title: '169. Majority Element',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/majority-element/',
        cpp: `class Solution {
public:
    int majorityElement(vector<int>& nums) {
        int cand = 0, cnt = 0;
        for (int x : nums) {
            if (cnt == 0) cand = x;
            cnt += (x == cand) ? 1 : -1;
        }
        return cand;
    }
};`,
        py: `class Solution:
    def majorityElement(self, nums: List[int]) -> int:
        cand = cnt = 0
        for x in nums:
            if cnt == 0:
                cand = x
            cnt += 1 if x == cand else -1
        return cand`,
      },
    ],
    codeforces: [
      {
        id: 'cf-282a',
        title: '282A · Bit++',
        difficulty: '800',
        url: 'https://codeforces.com/problemset/problem/282/A',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, x = 0;
    cin >> n;
    while (n--) {
        string s;
        cin >> s;
        if (s.find('+') != string::npos) x++;
        else x--;
    }
    cout << x << '\\n';
    return 0;
}`,
        py: `import sys

data = sys.stdin.read().split()
n = int(data[0])
print(sum(1 if '+' in s else -1 for s in data[1:n + 1]))`,
      },
      {
        id: 'cf-50a',
        title: '50A · Domino piling',
        difficulty: '800',
        url: 'https://codeforces.com/problemset/problem/50/A',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int m, n;
    cin >> m >> n;
    cout << (m * n) / 2 << '\\n';
    return 0;
}`,
        py: `import sys
m, n = map(int, sys.stdin.read().split())
print((m * n) // 2)`,
      },
    ],
    codechef: [
      {
        id: 'cc-squats',
        title: 'SQUATS · Squats',
        difficulty: '249',
        url: 'https://www.codechef.com/problems/SQUATS',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int t;
    cin >> t;
    while (t--) {
        int x;
        cin >> x;
        cout << x * 15 << '\\n';
    }
    return 0;
}`,
        py: `import sys

data = list(map(int, sys.stdin.read().split()))
print('\\n'.join(str(x * 15) for x in data[1:data[0] + 1]))`,
      },
      {
        id: 'cc-taxsaving',
        title: 'TAXSAVING · Saving Taxes',
        difficulty: '252',
        url: 'https://www.codechef.com/problems/TAXSAVING',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int t;
    cin >> t;
    while (t--) {
        int x, y;
        cin >> x >> y;
        cout << x - y << '\\n';
    }
    return 0;
}`,
        py: `import sys

data = list(map(int, sys.stdin.read().split()))
t = data[0]
print('\\n'.join(str(data[i] - data[i + 1]) for i in range(1, 2 * t, 2)))`,
      },
    ],
  },
  {
    day: 4,
    theme: 'Bit Manipulation & First Medium',
    leetcode: [
      {
        id: 'lc-136',
        title: '136. Single Number',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/single-number/',
        cpp: `class Solution {
public:
    int singleNumber(vector<int>& nums) {
        int x = 0;
        for (int v : nums) x ^= v;
        return x;
    }
};`,
        py: `class Solution:
    def singleNumber(self, nums: List[int]) -> int:
        x = 0
        for v in nums:
            x ^= v
        return x`,
      },
      {
        id: 'lc-268',
        title: '268. Missing Number',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/missing-number/',
        cpp: `class Solution {
public:
    int missingNumber(vector<int>& nums) {
        int n = nums.size(), ans = n;
        for (int i = 0; i < n; ++i) ans ^= i ^ nums[i];
        return ans;
    }
};`,
        py: `class Solution:
    def missingNumber(self, nums: List[int]) -> int:
        n = len(nums)
        return n * (n + 1) // 2 - sum(nums)`,
      },
      {
        id: 'lc-141',
        title: '141. Linked List Cycle',
        difficulty: 'Easy',
        url: 'https://leetcode.com/problems/linked-list-cycle/',
        cpp: `class Solution {
public:
    bool hasCycle(ListNode *head) {
        ListNode *slow = head, *fast = head;
        while (fast && fast->next) {
            slow = slow->next;
            fast = fast->next->next;
            if (slow == fast) return true;
        }
        return false;
    }
};`,
        py: `class Solution:
    def hasCycle(self, head: Optional[ListNode]) -> bool:
        slow = fast = head
        while fast and fast.next:
            slow = slow.next
            fast = fast.next.next
            if slow is fast:
                return True
        return False`,
      },
      {
        id: 'lc-53',
        title: '53. Maximum Subarray',
        difficulty: 'Medium',
        url: 'https://leetcode.com/problems/maximum-subarray/',
        cpp: `class Solution {
public:
    int maxSubArray(vector<int>& nums) {
        int cur = nums[0], best = nums[0];
        for (int i = 1; i < nums.size(); ++i) {
            cur = max(nums[i], cur + nums[i]);
            best = max(best, cur);
        }
        return best;
    }
};`,
        py: `class Solution:
    def maxSubArray(self, nums: List[int]) -> int:
        cur = best = nums[0]
        for x in nums[1:]:
            cur = max(x, cur + x)
            best = max(best, cur)
        return best`,
      },
    ],
    codeforces: [
      {
        id: 'cf-263a',
        title: '263A · Beautiful Matrix',
        difficulty: '800',
        url: 'https://codeforces.com/problemset/problem/263/A',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    for (int r = 0; r < 5; ++r) {
        for (int c = 0; c < 5; ++c) {
            int v;
            cin >> v;
            if (v == 1) {
                cout << abs(r - 2) + abs(c - 2) << '\\n';
                return 0;
            }
        }
    }
    return 0;
}`,
        py: `import sys

vals = list(map(int, sys.stdin.read().split()))
idx = vals.index(1)
r, c = divmod(idx, 5)
print(abs(r - 2) + abs(c - 2))`,
      },
      {
        id: 'cf-112a',
        title: '112A · Petya and Strings',
        difficulty: '800',
        url: 'https://codeforces.com/problemset/problem/112/A',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string a, b;
    cin >> a >> b;
    for (char& c : a) c = tolower(c);
    for (char& c : b) c = tolower(c);
    if (a < b) cout << -1 << '\\n';
    else if (a > b) cout << 1 << '\\n';
    else cout << 0 << '\\n';
    return 0;
}`,
        py: `import sys

a, b = sys.stdin.read().split()
a, b = a.lower(), b.lower()
print(-1 if a < b else (1 if a > b else 0))`,
      },
    ],
    codechef: [
      {
        id: 'cc-watercons',
        title: 'WATERCONS · Water Consumption',
        difficulty: '254',
        url: 'https://www.codechef.com/problems/WATERCONS',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int t;
    cin >> t;
    while (t--) {
        int x;
        cin >> x;
        cout << (x >= 2000 ? "YES" : "NO") << '\\n';
    }
    return 0;
}`,
        py: `import sys

data = list(map(int, sys.stdin.read().split()))
print('\\n'.join("YES" if x >= 2000 else "NO" for x in data[1:data[0] + 1]))`,
      },
      {
        id: 'cc-biryani',
        title: 'BIRYANI · Biryani classes',
        difficulty: '257',
        url: 'https://www.codechef.com/problems/BIRYANI',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int t;
    cin >> t;
    while (t--) {
        int x, y;
        cin >> x >> y;
        cout << x * y << '\\n';
    }
    return 0;
}`,
        py: `import sys

data = list(map(int, sys.stdin.read().split()))
t = data[0]
print('\\n'.join(str(data[i] * data[i + 1]) for i in range(1, 2 * t, 2)))`,
      },
    ],
  },
  {
    day: 5,
    theme: 'Medium Array Mastery',
    leetcode: [
      {
        id: 'lc-49',
        title: '49. Group Anagrams',
        difficulty: 'Medium',
        url: 'https://leetcode.com/problems/group-anagrams/',
        cpp: `class Solution {
public:
    vector<vector<string>> groupAnagrams(vector<string>& strs) {
        unordered_map<string, vector<string>> mp;
        for (string& s : strs) {
            string key = s;
            sort(key.begin(), key.end());
            mp[key].push_back(s);
        }
        vector<vector<string>> ans;
        for (auto& [k, v] : mp) ans.push_back(move(v));
        return ans;
    }
};`,
        py: `class Solution:
    def groupAnagrams(self, strs: List[str]) -> List[List[str]]:
        mp = defaultdict(list)
        for s in strs:
            mp[''.join(sorted(s))].append(s)
        return list(mp.values())`,
      },
      {
        id: 'lc-347',
        title: '347. Top K Frequent Elements',
        difficulty: 'Medium',
        url: 'https://leetcode.com/problems/top-k-frequent-elements/',
        cpp: `class Solution {
public:
    vector<int> topKFrequent(vector<int>& nums, int k) {
        unordered_map<int, int> cnt;
        for (int x : nums) cnt[x]++;
        vector<vector<int>> buckets(nums.size() + 1);
        for (auto& [num, f] : cnt) buckets[f].push_back(num);
        vector<int> ans;
        for (int f = nums.size(); f >= 1 && (int)ans.size() < k; --f) {
            for (int num : buckets[f]) {
                ans.push_back(num);
                if ((int)ans.size() == k) break;
            }
        }
        return ans;
    }
};`,
        py: `class Solution:
    def topKFrequent(self, nums: List[int], k: int) -> List[int]:
        return [num for num, _ in Counter(nums).most_common(k)]`,
      },
      {
        id: 'lc-238',
        title: '238. Product of Array Except Self',
        difficulty: 'Medium',
        url: 'https://leetcode.com/problems/product-of-array-except-self/',
        cpp: `class Solution {
public:
    vector<int> productExceptSelf(vector<int>& nums) {
        int n = nums.size();
        vector<int> ans(n, 1);
        int pref = 1;
        for (int i = 0; i < n; ++i) {
            ans[i] = pref;
            pref *= nums[i];
        }
        int suff = 1;
        for (int i = n - 1; i >= 0; --i) {
            ans[i] *= suff;
            suff *= nums[i];
        }
        return ans;
    }
};`,
        py: `class Solution:
    def productExceptSelf(self, nums: List[int]) -> List[int]:
        n = len(nums)
        ans = [1] * n
        pref = 1
        for i in range(n):
            ans[i] = pref
            pref *= nums[i]
        suff = 1
        for i in range(n - 1, -1, -1):
            ans[i] *= suff
            suff *= nums[i]
        return ans`,
      },
      {
        id: 'lc-15',
        title: '15. 3Sum',
        difficulty: 'Medium',
        url: 'https://leetcode.com/problems/3sum/',
        cpp: `class Solution {
public:
    vector<vector<int>> threeSum(vector<int>& nums) {
        sort(nums.begin(), nums.end());
        vector<vector<int>> ans;
        int n = nums.size();
        for (int i = 0; i < n; ++i) {
            if (i > 0 && nums[i] == nums[i - 1]) continue;
            int l = i + 1, r = n - 1;
            while (l < r) {
                int s = nums[i] + nums[l] + nums[r];
                if (s < 0) l++;
                else if (s > 0) r--;
                else {
                    ans.push_back({nums[i], nums[l], nums[r]});
                    while (l < r && nums[l] == nums[l + 1]) l++;
                    while (l < r && nums[r] == nums[r - 1]) r--;
                    l++; r--;
                }
            }
        }
        return ans;
    }
};`,
        py: `class Solution:
    def threeSum(self, nums: List[int]) -> List[List[int]]:
        nums.sort()
        ans = []
        n = len(nums)
        for i in range(n):
            if i > 0 and nums[i] == nums[i - 1]:
                continue
            l, r = i + 1, n - 1
            while l < r:
                s = nums[i] + nums[l] + nums[r]
                if s < 0:
                    l += 1
                elif s > 0:
                    r -= 1
                else:
                    ans.append([nums[i], nums[l], nums[r]])
                    while l < r and nums[l] == nums[l + 1]:
                        l += 1
                    while l < r and nums[r] == nums[r - 1]:
                        r -= 1
                    l += 1
                    r -= 1
        return ans`,
      },
    ],
    codeforces: [
      {
        id: 'cf-339a',
        title: '339A · Helpful Maths',
        difficulty: '800',
        url: 'https://codeforces.com/problemset/problem/339/A',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    vector<char> d;
    for (char c : s) if (c != '+') d.push_back(c);
    sort(d.begin(), d.end());
    for (int i = 0; i < d.size(); ++i) {
        if (i) cout << '+';
        cout << d[i];
    }
    cout << '\\n';
    return 0;
}`,
        py: `import sys
s = sys.stdin.read().strip()
print('+'.join(sorted(s.split('+'))))`,
      },
      {
        id: 'cf-281a',
        title: '281A · Word Capitalization',
        difficulty: '800',
        url: 'https://codeforces.com/problemset/problem/281/A',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string s;
    cin >> s;
    if (!s.empty()) s[0] = toupper(s[0]);
    cout << s << '\\n';
    return 0;
}`,
        py: `import sys
s = sys.stdin.read().strip()
print(s[0].upper() + s[1:] if s else '')`,
      },
    ],
    codechef: [
      {
        id: 'cc-fit',
        title: 'FIT · Fitness',
        difficulty: '258',
        url: 'https://www.codechef.com/problems/FIT',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int t;
    cin >> t;
    while (t--) {
        int x;
        cin >> x;
        cout << x * 10 << '\\n';
    }
    return 0;
}`,
        py: `import sys

data = list(map(int, sys.stdin.read().split()))
print('\\n'.join(str(x * 10) for x in data[1:data[0] + 1]))`,
      },
      {
        id: 'cc-prizepool',
        title: 'PRIZEPOOL · Total Prize Money',
        difficulty: '347',
        url: 'https://www.codechef.com/problems/PRIZEPOOL',
        cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int t;
    cin >> t;
    while (t--) {
        int x, y;
        cin >> x >> y;
        cout << 10 * x + 90 * y << '\\n';
    }
    return 0;
}`,
        py: `import sys

data = list(map(int, sys.stdin.read().split()))
t = data[0]
print('\\n'.join(str(10 * data[i] + 90 * data[i + 1]) for i in range(1, 2 * t, 2)))`,
      },
    ],
  },
];
