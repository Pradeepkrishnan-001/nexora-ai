import { useState, useEffect, useRef } from "react";
import "./App.css";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

function App() {
  const [message, setMessage] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeChatId, setActiveChatId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState("chat");
  const [isListening, setIsListening] = useState(false);
  const [, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState("");
  const [loadingText, setLoadingText] = useState("");
  const [videoMode, setVideoMode] = useState("text");
  const [activePage, setActivePage] = useState("chat");
  const [editingMessageIndex, setEditingMessageIndex] = useState(null);
  const [chatMenu, setChatMenu] = useState(null);
  const [notice, setNotice] = useState("");
  const abortControllerRef = useRef(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // TEXT-TO-SPEECH SETTINGS (browser-native; no paid voice API)
  const [voiceGender, setVoiceGender] = useState(
    () => localStorage.getItem("nexora-voice-gender") || "female"
  );
  const [autoSpeak, setAutoSpeak] = useState(
    () => localStorage.getItem("nexora-auto-speak") === "true"
  );
  const [availableVoices, setAvailableVoices] = useState([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const speechUtteranceRef = useRef(null);

  // COPY INDIVIDUAL MESSAGE
  const handleCopyMessage = async (content) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content || "");
        setNotice("Message copied to clipboard.");
      } else {
        const helper = document.createElement("textarea");
        helper.value = content || "";
        document.body.appendChild(helper);
        helper.select();
        document.execCommand("copy");
        helper.remove();
        setNotice("Message copied to clipboard.");
      }
    } catch (error) {
      setNotice("Unable to copy message. Please try again.");
    }
  };

  // EDIT INDIVIDUAL USER MESSAGE
  const handleEditMessage = (msg, index) => {
    if (msg.role !== "user") return;
    setMessage(msg.content || "");
    setEditingMessageIndex(index);
  };

  // CANCEL MESSAGE EDIT
  const cancelMessageEdit = () => {
    setEditingMessageIndex(null);
    setMessage("");
  };

  // CHAT IMAGE UPLOAD
  const [chatImageFile, setChatImageFile] = useState(null);
  const [chatImagePreview, setChatImagePreview] = useState("");

  // SETTINGS
  const [theme, setTheme] = useState(
    () => localStorage.getItem("nexora-theme") || "dark"
  );

  const [enterToSend, setEnterToSend] = useState(
    () => localStorage.getItem("nexora-enter-to-send") !== "false"
  );

  const [displayName, setDisplayName] = useState(
    () => localStorage.getItem("nexora-display-name") || "NEXORA User"
  );

  const [nameInput, setNameInput] = useState(
    () => localStorage.getItem("nexora-display-name") || "NEXORA User"
  );

  // SIGN IN
  const [showSignIn, setShowSignIn] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [signInName, setSignInName] = useState("");
  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("nexora-user");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  // PLANS
  const [currentPlan, setCurrentPlan] = useState(
    () => localStorage.getItem("nexora-plan") || "Free"
  );

  const [planCategory, setPlanCategory] = useState("personal");

  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);
  const chatImageInputRef = useRef(null);

  // CHAT HISTORY
  const [chatHistory, setChatHistory] = useState(() => {
    try {
      const savedChats = localStorage.getItem("nexora-chats");
      return savedChats ? JSON.parse(savedChats) : [];
    } catch {
      return [];
    }
  });

  // SAVED ITEMS
  const [savedItems, setSavedItems] = useState(() => {
    try {
      const saved = localStorage.getItem("nexora-saved-items");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // SAVE SETTINGS
  useEffect(() => {
    localStorage.setItem("nexora-theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("nexora-enter-to-send", String(enterToSend));
  }, [enterToSend]);

  useEffect(() => {
    localStorage.setItem("nexora-display-name", displayName);
  }, [displayName]);

  useEffect(() => {
    localStorage.setItem("nexora-plan", currentPlan);
  }, [currentPlan]);

  // LOAD AVAILABLE BROWSER VOICES
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;

    const loadVoices = () => {
      setAvailableVoices(window.speechSynthesis.getVoices());
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
    };
  }, []);

  // SAVE VOICE PREFERENCES
  useEffect(() => {
    localStorage.setItem("nexora-voice-gender", voiceGender);
  }, [voiceGender]);

  useEffect(() => {
    localStorage.setItem("nexora-auto-speak", String(autoSpeak));
  }, [autoSpeak]);

  // FIND A VOICE THAT MATCHES THE SELECTED GENDER
  const getSelectedSpeechVoice = () => {
    const languageVoices = availableVoices.filter((voice) =>
      /^en(-|_)/i.test(voice.lang || "")
    );
    const candidates = languageVoices.length ? languageVoices : availableVoices;

    const genderPattern =
      voiceGender === "male"
        ? /male|david|mark|guy|daniel|alex|james|google uk english male/i
        : /female|zira|samantha| victoria|karen|susan|aria|jenny|google us english/i;

    return (
      candidates.find((voice) => genderPattern.test(
        `${voice.name} ${voice.voiceURI}`
      )) || candidates[0] || null
    );
  };

  // STOP CURRENTLY PLAYING SPEECH
  const handleStopSpeaking = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    speechUtteranceRef.current = null;
    setIsSpeaking(false);
  };

  // READ AN AI MESSAGE ALOUD
  const handleReadAloud = (text) => {
    if (!("speechSynthesis" in window)) {
      setNotice("Text-to-speech is not supported in this browser.");
      return;
    }

    const cleanText = (text || "").trim();
    if (!cleanText) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(cleanText);
    const selectedVoice = getSelectedSpeechVoice();

    if (selectedVoice) {
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang || "en-US";
    } else {
      utterance.lang = "en-US";
    }

    utterance.rate = 1;
    utterance.pitch = 1;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => {
      setIsSpeaking(false);
      speechUtteranceRef.current = null;
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      speechUtteranceRef.current = null;
    };

    speechUtteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  // STOP SPEECH WHEN THE APP COMPONENT IS UNMOUNTED
  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // KEYBOARD SHORTCUTS
  useEffect(() => {
    const handleShortcuts = (event) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "o"
      ) {
        event.preventDefault();
        handleNewChat();
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setSearchOpen(true);
        setSearchQuery("");
      }

      if (event.key === "Escape") {
        setChatMenu(null);
      }
    };

    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // SAVE CHAT HISTORY
  // Uploaded and generated image data is excluded to avoid filling localStorage.
  useEffect(() => {
    try {
      const chatsToSave = chatHistory.map((chat) => ({
        ...chat,
        messages: (chat.messages || []).map(
          ({ image, uploadedImage, ...msg }) => msg
        ),
      }));
      localStorage.setItem("nexora-chats", JSON.stringify(chatsToSave));
    } catch (error) {
      console.error("Could not save chat history:", error);
      setNotice(
        "Browser storage is full. Remove old conversations or saved items and try again."
      );
    }
  }, [chatHistory]);

  // SAVE ITEMS
  useEffect(() => {
    try {
      localStorage.setItem("nexora-saved-items", JSON.stringify(savedItems));
    } catch (error) {
      console.error("Could not save items:", error);
      setNotice("Storage is full. Try removing some saved items.");
    }
  }, [savedItems]);

  const messages =
    chatHistory.find((chat) => chat.id === activeChatId)?.messages || [];

  const filteredChats = [...chatHistory]
    .filter((chat) => {
      const query = searchQuery.trim().toLowerCase();
      if (!query) return true;

      const titleMatch = chat.title?.toLowerCase().includes(query);
      const messageMatch = chat.messages?.some((msg) =>
        msg.content?.toLowerCase().includes(query)
      );

      return titleMatch || messageMatch;
    })
    .sort(
      (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
    );

  // ADD MESSAGE
  const addMessage = (chatId, newMessage, title = "New Chat") => {
    setChatHistory((prev) => {
      const existingChat = prev.find((chat) => chat.id === chatId);

      if (existingChat) {
        return prev.map((chat) =>
          chat.id === chatId
            ? { ...chat, messages: [...chat.messages, newMessage] }
            : chat
        );
      }

      return [
        ...prev,
        {
          id: chatId,
          title: title.slice(0, 30),
          messages: [newMessage],
        },
      ];
    });
  };

  // CHAT MANAGEMENT: RENAME
  const handleRenameChat = (chatId) => {
    const chat = chatHistory.find((item) => item.id === chatId);
    if (!chat) return;

    const nextTitle = window.prompt(
      "Enter a new chat title:",
      chat.title || "New Chat"
    );

    if (nextTitle === null) return;

    const trimmedTitle = nextTitle.trim();

    if (!trimmedTitle) {
      alert("Chat title cannot be empty.");
      return;
    }

    setChatHistory((previous) =>
      previous.map((item) =>
        item.id === chatId
          ? { ...item, title: trimmedTitle.slice(0, 60) }
          : item
      )
    );

    setChatMenu(null);
  };

  // DELETE CHAT
  const handleDeleteChat = (chatId) => {
    if (
      !window.confirm(
        "Delete this conversation permanently from this browser?"
      )
    ) {
      return;
    }

    setChatHistory((previous) =>
      previous.filter((item) => item.id !== chatId)
    );

    if (activeChatId === chatId) {
      setActiveChatId(null);
      setMessage("");
      setEditingMessageIndex(null);
    }

    setChatMenu(null);
  };

  // PIN CHAT
  const handlePinChat = (chatId) => {
    setChatHistory((previous) =>
      previous.map((item) =>
        item.id === chatId
          ? { ...item, pinned: !item.pinned }
          : item
      )
    );

    setChatMenu(null);
  };

  // SHARE CHAT
  const handleShareChat = async (chatId) => {
    const chat = chatHistory.find((item) => item.id === chatId);
    if (!chat) return;

    const transcript =
      `${chat.title || "NEXORA conversation"}\n\n` +
      chat.messages
        .map(
          (item) =>
            `${item.role === "user" ? "You" : "NEXORA"}: ${
              item.content || "[media]"
            }`
        )
        .join("\n\n");

    try {
      if (navigator.share) {
        await navigator.share({
          title: chat.title || "NEXORA conversation",
          text: transcript,
        });
      } else {
        await navigator.clipboard.writeText(transcript);
        alert("Conversation copied. You can now share it.");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        alert("Unable to share this conversation.");
      }
    }

    setChatMenu(null);
  };

  // EXPLORE TOOL ACTION
  // eslint-disable-next-line no-unused-vars
  const openTool = (toolName, instruction) => {
    setMode("chat");
    setMessage(`${instruction}\n\n`);
    setActivePage("chat");
    setChatMenu(null);
  };

  // DOWNLOAD GENERATED IMAGE WITHOUT OPENING A NEW TAB
  const handleDownloadImage = async (
    imageValue,
    fileName = "nexora-image.png"
  ) => {
    if (!imageValue) {
      setNotice("No image is available to download.");
      return;
    }

    try {
      const value = String(imageValue).trim();
      let imageBlob;

      // Data URLs can be decoded locally without making a cross-origin request.
      if (value.startsWith("data:image/")) {
        const commaIndex = value.indexOf(",");
        if (commaIndex === -1) {
          throw new Error("The image data URL is invalid.");
        }

        const metadata = value.slice(0, commaIndex);
        const encodedData = value.slice(commaIndex + 1);
       const mimeMatch = metadata.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64$/i);

        if (!mimeMatch) {
          throw new Error("The image data format is not supported.");
        }

        const binary = atob(encodedData.replace(/\\s/g, ""));
        const bytes = new Uint8Array(binary.length);

        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }

        imageBlob = new Blob([bytes], { type: mimeMatch[1] });
      } else if (/^https?:\/\//i.test(value)) {
        // Older messages may still contain an external image URL.
        // Route the request through our same-origin API to avoid browser CORS.
        const response = await fetch("/api/download-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageUrl: value }),
        });

        if (!response.ok) {
          let errorMessage = "The image server could not prepare the download.";
          try {
            const errorData = await response.json();
            errorMessage = errorData.error || errorMessage;
          } catch {
            // Keep the fallback message when the response is not JSON.
          }
          throw new Error(errorMessage);
        }

        imageBlob = await response.blob();
      } else {
        // AI Horde can also return raw Base64 image data.
        const base64 = value.replace(/^data:[^,]*,/, "").replace(/\\s/g, "");
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);

        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }

        imageBlob = new Blob([bytes], { type: "image/png" });
      }

      if (!imageBlob || !imageBlob.type.startsWith("image/") || imageBlob.size === 0) {
        throw new Error("The downloaded data is not a valid image.");
      }

      const extensionByType = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "image/gif": "gif",
      };
      const extension = extensionByType[imageBlob.type] || "png";
      const safeFileName = /\\.(png|jpe?g|webp|gif)$/i.test(fileName)
        ? fileName
        : `${fileName}.${extension}`;

      const objectUrl = URL.createObjectURL(imageBlob);
      const downloadLink = document.createElement("a");

      downloadLink.href = objectUrl;
      downloadLink.download = safeFileName;
      downloadLink.style.display = "none";
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();

      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
      setNotice("Image download started.");
    } catch (error) {
      console.error("Image download error:", error);
      setNotice(error.message || "Image download failed. Please try again.");
    }
  };

  // REUSE THE ORIGINAL PROMPT TO CREATE AN EDITED VERSION
  const handleEditGeneratedImage = (imageIndex) => {
    const previousUserMessage = [...messages]
      .slice(0, imageIndex)
      .reverse()
      .find((item) => item.role === "user");

    setMode("image");
    setMessage(previousUserMessage?.content || "Create an edited version of this image: ");
    setActivePage("chat");
  };

  const handleSaveItem = (item) => {
    const exists = savedItems.some(
      (saved) =>
        saved.content === item.content &&
        saved.image === item.image &&
        saved.video === item.video
    );

    if (exists) {
      alert("This item is already saved.");
      return;
    }

    setSavedItems((previous) => [
      ...previous,
      {
        ...item,
        id: Date.now(),
        savedAt: new Date().toLocaleDateString(),
      },
    ]);

    alert("Item saved successfully!");
  };

  // SAVE ENTIRE CHAT
  const handleSaveChat = (chatId) => {
    const chat = chatHistory.find((item) => item.id === chatId);

    if (!chat) {
      alert("Chat not found.");
      return;
    }

    const fullConversation = chat.messages
      .map((msg) => {
        const speaker = msg.role === "user" ? "You" : "NEXORA AI";
        return `${speaker}:\n${msg.content || ""}`;
      })
      .join("\n\n--------------------\n\n");

    handleSaveItem({
      content: fullConversation,
      role: "chat",
      title: chat.title || "Saved Chat",
      type: "chat",
      chatId: chat.id,
    });

    setChatMenu(null);
  };

  // REMOVE SAVED ITEM
  const handleRemoveSavedItem = (id) => {
    setSavedItems((previous) =>
      previous.filter((item) => item.id !== id)
    );
  };

  // SAVE DISPLAY NAME
  const handleSaveName = () => {
    const trimmedName = nameInput.trim();

    if (!trimmedName) {
      alert("Please enter a display name.");
      return;
    }

    setDisplayName(trimmedName);
    alert("Display name updated!");
  };

  // CLEAR CHAT HISTORY
  const handleClearChats = () => {
    if (
      !window.confirm(
        "Are you sure you want to clear all chat history?"
      )
    ) {
      return;
    }

    setChatHistory([]);
    setActiveChatId(null);
    setMessage("");
    setChatImageFile(null);
    setChatImagePreview("");

    alert("Chat history cleared.");
  };

  // CLEAR SAVED ITEMS
  const handleClearSaved = () => {
    if (
      !window.confirm(
        "Are you sure you want to remove all saved items?"
      )
    ) {
      return;
    }

    setSavedItems([]);
    alert("Saved items cleared.");
  };

  // OPEN SIGN IN
  const openSignIn = () => {
    setIsSignUp(false);
    setSignInName("");
    setSignInEmail("");
    setSignInPassword("");
    setShowPassword(false);
    setShowSignIn(true);
  };

  // SIGN IN / SIGN UP
  const handleSignIn = (event) => {
    event.preventDefault();

    const name = signInName.trim();
    const email = signInEmail.trim();

    if (!email || !signInPassword) {
      alert("Please enter your email and password.");
      return;
    }

    if (signInPassword.length < 6) {
      alert("Password must contain at least 6 characters.");
      return;
    }

    if (isSignUp && !name) {
      alert("Please enter your name.");
      return;
    }

    const userData = {
      name: isSignUp ? name : email.split("@")[0],
      email,
    };

    localStorage.setItem("nexora-user", JSON.stringify(userData));

    setUser(userData);
    setDisplayName(userData.name);
    setNameInput(userData.name);
    setShowSignIn(false);
    setSignInName("");
    setSignInEmail("");
    setSignInPassword("");
    setShowPassword(false);

    alert(
      isSignUp
        ? "Account created successfully!"
        : "Signed in successfully!"
    );
  };

  // GOOGLE SIGN IN PLACEHOLDER
  const handleGoogleSignIn = () => {
    alert(
      "Google Sign In is not connected yet. Real Google authentication requires OAuth setup."
    );
  };

  // SIGN OUT
  const handleSignOut = () => {
    if (!window.confirm("Are you sure you want to sign out?")) {
      return;
    }

    localStorage.removeItem("nexora-user");

    setUser(null);
    setSignInName("");
    setSignInEmail("");
    setSignInPassword("");

    alert("Signed out successfully!");
  };

  // PLAN ACTIONS
  const openPlans = () => {
    setActivePage("plans");
    setSidebarOpen(false);
  };

  const handleChoosePlan = (plan) => {
    if (plan === "Pro") {
      alert("The NEXORA Pro plan is coming soon!");
      return;
    }

    if (plan === "Plus") {
      const confirmUpgrade = window.confirm(
        "This is a preview of the NEXORA Plus plan. No payment will be taken. Would you like to select Plus as your demo plan?"
      );

      if (!confirmUpgrade) return;
    }

    setCurrentPlan(plan);

    alert(
      `Your demo plan is now ${plan}. No payment has been made.`
    );
  };

  // REMOVE CHAT IMAGE
  const removeChatImage = () => {
    setChatImageFile(null);
    setChatImagePreview("");

    if (chatImageInputRef.current) {
      chatImageInputRef.current.value = "";
    }
  };

  // CHAT IMAGE SELECTION
  const handleChatImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      alert("Please select a PNG, JPG, JPEG or WEBP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      alert("Please select an image smaller than 3 MB.");
      event.target.value = "";
      return;
    }

    setChatImageFile(file);

    const reader = new FileReader();

    reader.onload = () => {
      setChatImagePreview(reader.result);
    };

    reader.onerror = () => {
      alert("Could not read this image. Please try another one.");
      removeChatImage();
    };

    reader.readAsDataURL(file);
  };

  // NEW CHAT
  const handleNewChat = () => {
    setActiveChatId(null);
    setMessage("");
    setMode("chat");
    setVideoMode("text");
    setVideoFile(null);
    setVideoPreview("");
    setEditingMessageIndex(null);
    removeChatImage();
    setActivePage("chat");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // NORMAL CHAT WITH CONVERSATION MEMORY AND IMAGE SUPPORT
  // VOICE CHAT CAN PASS A TRANSCRIPT DIRECTLY AND FORCE A SPOKEN REPLY
  const handleSend = async (voiceMessage = null, speakReply = false) => {
    const trimmedMessage =
      (typeof voiceMessage === "string" ? voiceMessage : message).trim();

    if ((!trimmedMessage && !chatImagePreview) || isLoading) return;

    const chatId = activeChatId || Date.now();
    const wasEditing =
      editingMessageIndex !== null && activeChatId;

    // Read the existing conversation before changing chat state.
    const existingChat = chatHistory.find(
      (chat) => chat.id === chatId
    );

    const existingMessages = existingChat?.messages || [];

    // When editing, only send messages that came before the edited message.
    const messagesBeforeCurrent = wasEditing
      ? existingMessages.slice(0, editingMessageIndex)
      : existingMessages;

    const historyForRequest = messagesBeforeCurrent
      .filter(
        (item) =>
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string" &&
          item.content.trim()
      )
      .map((item) => ({
        role: item.role,
        content: item.content,
      }));

    if (wasEditing) {
      setChatHistory((previous) =>
        previous.map((chat) =>
          chat.id === chatId
            ? {
                ...chat,
                messages: chat.messages.slice(0, editingMessageIndex),
              }
            : chat
        )
      );

      setEditingMessageIndex(null);
    }

    const userContent =
      trimmedMessage || "Please describe this image.";

    const uploadedImage = chatImagePreview;
    const uploadedImageMimeType = chatImageFile?.type || null;

    addMessage(
      chatId,
      {
        role: "user",
        content: userContent,
        uploadedImage: uploadedImage || null,
      },
      userContent
    );

    setActiveChatId(chatId);
    setMessage("");
    removeChatImage();
    setIsLoading(true);

    setLoadingText(
      uploadedImage
        ? "NEXORA is analyzing your image..."
        : "NEXORA is thinking..."
    );

    try {
      abortControllerRef.current = new AbortController();

      const response = await fetch("/api/chat", {
        method: "POST",
        signal: abortControllerRef.current.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: userContent,
          history: historyForRequest,
          imageData: uploadedImage || null,
          imageMimeType: uploadedImageMimeType,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Chat request failed.");
      }

      const assistantReply = data.reply || "I couldn't generate a response.";
      addMessage(chatId, {
        role: "assistant",
        content: assistantReply,
      });
      if (autoSpeak || speakReply) handleReadAloud(assistantReply);
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("Chat Error:", error);

        addMessage(chatId, {
          role: "assistant",
          content:
            error.message ||
            "Sorry, I could not generate a response.",
        });
      }
    } finally {
      abortControllerRef.current = null;
      setIsLoading(false);
      setLoadingText("");
    }
  };

  // STOP CURRENT CHAT RESPONSE
  const handleStopGeneration = () => {
    handleStopSpeaking();
    abortControllerRef.current?.abort();
    setIsLoading(false);
    setLoadingText("");
  };

  // REGENERATE AN ASSISTANT RESPONSE WITH PREVIOUS CONVERSATION CONTEXT
  const handleRegenerate = async (assistantIndex) => {
    if (!activeChatId || isLoading) return;

    const chat = chatHistory.find(
      (item) => item.id === activeChatId
    );

    if (!chat) return;

    let userIndex = assistantIndex - 1;

    while (
      userIndex >= 0 &&
      chat.messages[userIndex].role !== "user"
    ) {
      userIndex--;
    }

    if (userIndex < 0) return;

    const prompt = chat.messages[userIndex].content || "";

    // Include only messages before the prompt being regenerated.
    const historyForRequest = chat.messages
      .slice(0, userIndex)
      .filter(
        (item) =>
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string" &&
          item.content.trim()
      )
      .map((item) => ({
        role: item.role,
        content: item.content,
      }));

    setChatHistory((previous) =>
      previous.map((item) =>
        item.id === activeChatId
          ? {
              ...item,
              messages: item.messages.slice(0, assistantIndex),
            }
          : item
      )
    );

    setIsLoading(true);
    setLoadingText("NEXORA is generating a new response...");

    try {
      abortControllerRef.current = new AbortController();

      const response = await fetch("/api/chat", {
        method: "POST",
        signal: abortControllerRef.current.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: prompt,
          history: historyForRequest,
          imageData: null,
          imageMimeType: null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Could not regenerate response."
        );
      }

      const assistantReply = data.reply || "I couldn't generate a response.";
      addMessage(activeChatId, {
        role: "assistant",
        content: assistantReply,
      });
      if (autoSpeak) handleReadAloud(assistantReply);
    } catch (error) {
      if (error.name !== "AbortError") {
        addMessage(activeChatId, {
          role: "assistant",
          content: error.message || "Regeneration failed.",
        });
      }
    } finally {
      abortControllerRef.current = null;
      setIsLoading(false);
      setLoadingText("");
    }
  };

  // IMAGE GENERATION
  const handleGenerateImage = async () => {
    const trimmedPrompt = message.trim();

    if (!trimmedPrompt || isLoading) return;

    const chatId = activeChatId || Date.now();

    addMessage(
      chatId,
      {
        role: "user",
        content: trimmedPrompt,
      },
      trimmedPrompt
    );

    setActiveChatId(chatId);
    setMessage("");
    setIsLoading(true);
    setLoadingText("NEXORA is creating your image...");

    try {
      abortControllerRef.current = new AbortController();

      const response = await fetch("/api/images", {
        method: "POST",
        signal: abortControllerRef.current.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: trimmedPrompt,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.id) {
        throw new Error(
          data.error || "Image generation request failed."
        );
      }

      let generatedImage = null;

      for (let attempt = 0; attempt < 60; attempt++) {
        setLoadingText(
          `NEXORA is creating your image... (${attempt + 1}/60)`
        );

        await new Promise((resolve) => setTimeout(resolve, 3000));

        const statusResponse = await fetch(
          `/api/images-status?id=${encodeURIComponent(data.id)}`,
          {
            signal: abortControllerRef.current.signal,
          }
        );

        const statusData = await statusResponse.json();

        if (!statusResponse.ok) {
          throw new Error(
            statusData.error || "Could not check image status."
          );
        }

        if (
          statusData.status === "complete" ||
          statusData.status === "completed"
        ) {
          generatedImage = statusData.image;
          break;
        }

        if (statusData.status === "failed") {
          throw new Error(
            statusData.error || "Image generation failed."
          );
        }
      }

      if (!generatedImage) {
        throw new Error(
          "Image is taking too long. Please try again later."
        );
      }

      addMessage(chatId, {
        role: "assistant",
        content: "Your image is ready!",
        image: generatedImage,
      });
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("Image Error:", error);

        addMessage(chatId, {
          role: "assistant",
          content: error.message || "Image generation failed.",
        });
      }
    } finally {
      abortControllerRef.current = null;
      setIsLoading(false);
      setLoadingText("");
    }
  };

  // VIDEO IMAGE UPLOAD
  const handleVideoFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select an image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      alert("Please select an image smaller than 3 MB.");
      event.target.value = "";
      return;
    }

    setVideoFile(file);

    const reader = new FileReader();

    reader.onload = () => {
      setVideoPreview(reader.result);
    };

    reader.onerror = () => {
      alert("Could not read the selected image.");
      removeVideoImage();
    };

    reader.readAsDataURL(file);
  };

  // REMOVE VIDEO IMAGE
  const removeVideoImage = () => {
    setVideoFile(null);
    setVideoPreview("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // VIDEO GENERATION
  const handleGenerateVideo = async () => {
    const trimmedPrompt = message.trim();

    if (!trimmedPrompt || isLoading) return;

    if (videoMode === "image" && !videoPreview) {
      alert("Please upload an image for Image-to-Video.");
      return;
    }

    const chatId = activeChatId || Date.now();

    const videoPrompt =
      videoMode === "image"
        ? `${trimmedPrompt} (Image-to-Video)`
        : `${trimmedPrompt} (Text-to-Video)`;

    addMessage(
      chatId,
      {
        role: "user",
        content: videoPrompt,
      },
      trimmedPrompt
    );

    setActiveChatId(chatId);
    setMessage("");
    setIsLoading(true);
    setLoadingText("NEXORA is preparing your video...");

    try {
      abortControllerRef.current = new AbortController();

      const response = await fetch("/api/videos", {
        method: "POST",
        signal: abortControllerRef.current.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: trimmedPrompt,
          imageData: videoMode === "image" ? videoPreview : null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Video generation request failed."
        );
      }

      const videoId = data.video_id || data.id;

      if (!videoId) {
        throw new Error("The video API did not return a video ID.");
      }

      let generatedVideo = null;

      for (let attempt = 0; attempt < 60; attempt++) {
        setLoadingText(
          `NEXORA is creating your video... (${attempt + 1}/60)`
        );

        await new Promise((resolve) => setTimeout(resolve, 5000));

        const statusResponse = await fetch(
          `/api/videos-status?id=${encodeURIComponent(videoId)}`,
          {
            signal: abortControllerRef.current.signal,
          }
        );

        const statusData = await statusResponse.json();

        if (!statusResponse.ok) {
          throw new Error(
            statusData.error || "Could not check video status."
          );
        }

        if (statusData.status === "completed") {
          generatedVideo = statusData.url;
          break;
        }

        if (statusData.status === "failed") {
          throw new Error(
            statusData.error || "Video generation failed."
          );
        }
      }

      if (!generatedVideo) {
        throw new Error(
          "Video is taking too long. Please try again later."
        );
      }

      addMessage(chatId, {
        role: "assistant",
        content: "Your video is ready!",
        video: generatedVideo,
      });

      removeVideoImage();
      setVideoMode("text");
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("Video Error:", error);

        addMessage(chatId, {
          role: "assistant",
          content: error.message || "Video generation failed.",
        });
      }
    } finally {
      abortControllerRef.current = null;
      setIsLoading(false);
      setLoadingText("");
    }
  };

  // VOICE INPUT
  const startListening = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Voice input is not supported. Please use Chrome.");
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognitionRef.current = recognition;

    recognition.onstart = () => setIsListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript.trim();

      if (!transcript) return;

      // Send the recognized words automatically and speak NEXORA's reply.
      setMessage(transcript);
      handleSend(transcript, true);
    };

    recognition.onerror = (event) => {
      console.error("Voice recognition error:", event.error);
      setIsListening(false);
    };

    recognition.onend = () => setIsListening(false);

    recognition.start();
  };

  // SUBMIT
  const handleSubmit = () => {
    if (isLoading) return;

    if (mode === "image") {
      handleGenerateImage();
    } else if (mode === "video") {
      handleGenerateVideo();
    } else {
      handleSend();
    }
  };

  // ENTER KEY
  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey && enterToSend) {
      event.preventDefault();
      handleSubmit();
    }
  };

  // PROMPT BOX
  const renderPromptBox = () => (
    <div className="prompt-container">
      {editingMessageIndex !== null && (
        <div className="editing-message-notice">
          Editing message
          <button type="button" onClick={cancelMessageEdit}>
            Cancel
          </button>
        </div>
      )}

      {mode === "chat" && chatImagePreview && (
        <div className="chat-image-preview-wrapper">
          <div className="chat-image-preview-card">
            <img
              src={chatImagePreview}
              alt="Selected upload preview"
              className="chat-image-preview"
            />

            <button
              type="button"
              className="remove-chat-image"
              onClick={removeChatImage}
              disabled={isLoading}
              title="Remove image"
              aria-label="Remove uploaded image"
            >
              ×
            </button>
          </div>

          <span className="chat-image-file-name">
            {chatImageFile?.name}
          </span>
        </div>
      )}

      <textarea
        placeholder={
          mode === "image"
            ? "Describe the image you want NEXORA to create..."
            : mode === "video"
            ? "Describe the video you want NEXORA to create..."
            : "Ask Nexora Anything..."
        }
        rows="1"
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        onKeyDown={handleKeyDown}
        disabled={isLoading}
      />

      {mode === "video" && (
        <div className="video-upload-section">
          <div className="video-mode-selector">
            <button
              type="button"
              className={`video-type-option ${
                videoMode === "text" ? "active" : ""
              }`}
              onClick={() => {
                setVideoMode("text");
                removeVideoImage();
              }}
              disabled={isLoading}
            >
              <span>✦</span> Text to Video
            </button>

            <button
              type="button"
              className={`video-type-option ${
                videoMode === "image" ? "active" : ""
              }`}
              onClick={() => setVideoMode("image")}
              disabled={isLoading}
            >
              <span>▧</span> Image to Video
            </button>
          </div>

          {videoMode === "image" && (
            <div className="video-image-upload">
              <input
                id="video-image-input"
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={handleVideoFile}
              />

              {!videoPreview && (
                <button
                  type="button"
                  className="attach-btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoading}
                >
                  + Upload Starting Image
                </button>
              )}

              {videoPreview && (
                <div className="video-preview-wrapper">
                  <img
                    src={videoPreview}
                    alt="Selected starting frame"
                    className="video-image-preview"
                  />

                  <button
                    type="button"
                    className="remove-video-image"
                    onClick={removeVideoImage}
                    aria-label="Remove image"
                    title="Remove image"
                    disabled={isLoading}
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="prompt-actions">
        {mode === "chat" && (
          <input
            ref={chatImageInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={handleChatImage}
          />
        )}

        <div className="right-actions">
          {mode === "chat" && (
            <button
              className="chat-attach-btn"
              type="button"
              title="Upload an image"
              onClick={() => chatImageInputRef.current?.click()}
              disabled={isLoading}
            >
              <span>＋</span>
              <span>Attach</span>
            </button>
          )}

          <button
            className={`mode-btn ${mode === "chat" ? "active" : ""}`}
            type="button"
            onClick={() => setMode("chat")}
            disabled={isLoading}
          >
            Chat
          </button>

          <button
            className={`mode-btn ${mode === "image" ? "active" : ""}`}
            type="button"
            onClick={() => setMode("image")}
            disabled={isLoading}
          >
            ▧ Create Image
          </button>

          <button
            className={`mode-btn ${mode === "video" ? "active" : ""}`}
            type="button"
            onClick={() => setMode("video")}
            disabled={isLoading}
          >
            ▶ Create Video
          </button>

          {mode === "chat" && (
            <button
              className={`voice-btn ${isListening ? "active" : ""}`}
              title={isListening ? "Stop listening" : "Talk to NEXORA"}
              aria-label={isListening ? "Stop listening" : "Talk to NEXORA"}
              type="button"
              onClick={() =>
                isListening
                  ? recognitionRef.current?.stop()
                  : startListening()
              }
              disabled={isLoading}
            >
              {isListening ? "⏹ Listening..." : "🎙 Talk"}
            </button>
          )}

          <button
            className="send-btn"
            title={isLoading ? "Stop generation" : "Submit"}
            onClick={isLoading ? handleStopGeneration : handleSubmit}
            disabled={
              !isLoading &&
              (mode === "chat"
                ? !message.trim() && !chatImagePreview
                : !message.trim())
            }
            type="button"
          >
            {isLoading
              ? "■"
              : mode === "image"
              ? "✦"
              : mode === "video"
              ? "▶"
              : "↑"}
          </button>
        </div>
      </div>
    </div>
  );

  // PLANS PAGE
  const renderPlansPage = () => (
    <section className="plans-page">
      <div className="plans-heading">
        <span className="page-tag">NEXORA MEMBERSHIP</span>
        <h1>Choose your NEXORA plan</h1>
        <p>Unlock more possibilities with advanced AI features.</p>

        <div className="plan-category-switch">
          <button
            className={planCategory === "personal" ? "active" : ""}
            onClick={() => setPlanCategory("personal")}
          >
            Personal
          </button>

          <button
            className={planCategory === "business" ? "active" : ""}
            onClick={() => setPlanCategory("business")}
          >
            Business
          </button>
        </div>
      </div>

      <div className="plans-grid">
        <div
          className={`plan-card ${
            currentPlan === "Free" ? "current-plan" : ""
          }`}
        >
          <div className="plan-card-top">
            <span className="plan-name">Free</span>
            {currentPlan === "Free" && (
              <span className="current-plan-label">CURRENT PLAN</span>
            )}
          </div>

          <h2>Try NEXORA AI</h2>
          <p className="plan-description">
            Explore AI and bring your ideas to life.
          </p>

          <button
            className="plan-action secondary-plan-action"
            onClick={() => handleChoosePlan("Free")}
          >
            {currentPlan === "Free" ? "Your current plan" : "Choose Free"}
          </button>

          <div className="plan-price">
            <strong>₹0</strong>
            <span>/ month</span>
          </div>

          <ul className="plan-features">
            <li><span>◉</span> Everyday AI text chats</li>
            <li><span>▧</span> Limited image creation</li>
            <li><span>◈</span> Basic chat history</li>
            <li><span>♧</span> Voice input</li>
            <li><span>✦</span> Explore AI tools</li>
          </ul>
        </div>

        <div
          className={`plan-card plus-plan ${
            currentPlan === "Plus" ? "current-plan" : ""
          }`}
        >
          <div className="plan-card-top">
            <span className="plan-name">Plus</span>
            <span className="limited-label">◉ LIMITED TIME</span>
          </div>

          <h2>Advanced capabilities</h2>
          <p className="plan-description">
            More creative power for your everyday work.
          </p>

          <button
            className="plan-action primary-plan-action"
            onClick={() => handleChoosePlan("Plus")}
          >
            ✦ {currentPlan === "Plus" ? "Your current plan" : "Explore Plus"}
          </button>

          <div className="plan-price">
            <del>₹1,999</del>
            <strong>₹0</strong>
            <span>/ month</span>
          </div>

          <p className="plan-small-note">
            Promotional preview price shown for design purposes.
          </p>

          <ul className="plan-features">
            <li><span>✧</span> Advanced AI chat experience</li>
            <li><span>▧</span> Higher image creation limits</li>
            <li><span>◈</span> Expanded chat history</li>
            <li><span>♧</span> Enhanced voice experience</li>
            <li><span>⌘</span> Priority access to AI tools</li>
            <li><span>✦</span> More room for your projects</li>
          </ul>
        </div>

        <div className="plan-card pro-plan">
          <div className="plan-card-top">
            <span className="plan-name">Pro</span>
            <span className="pro-label">COMING SOON</span>
          </div>

          <h2>Maximum AI power</h2>
          <p className="plan-description">
            Built for advanced creators and demanding projects.
          </p>

          <button
            className="plan-action pro-plan-action"
            onClick={() => handleChoosePlan("Pro")}
          >
            ✦ Coming Soon
          </button>

          <div className="plan-price">
            <strong>Pro</strong>
            <span> plan</span>
          </div>

          <p className="plan-small-note">
            Plan details and pricing will be announced later.
          </p>

          <ul className="plan-features">
            <li><span>✧</span> Everything in Plus</li>
            <li><span>▧</span> Advanced creative tools</li>
            <li><span>◈</span> Larger project workspace</li>
            <li><span>♧</span> Enhanced AI capabilities</li>
            <li><span>⌘</span> Advanced productivity tools</li>
            <li><span>✦</span> Premium NEXORA experience</li>
          </ul>
        </div>
      </div>

      <p className="plans-disclaimer">
        NEXORA plans are currently a frontend preview. Plan selection does not
        activate paid features or process payments.
      </p>
    </section>
  );

  return (
    <div
      className={`app ${theme === "light" ? "light-theme" : ""}`}
      onClick={(event) => {
        if (chatMenu && !event.target.closest(".chat-context-menu")) {
          setChatMenu(null);
        }
      }}
    >
      {/* MOBILE SIDEBAR BACKDROP */}
      {sidebarOpen && (
        <div
          className="mobile-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      {/* SIDEBAR */}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <span className="sidebar-logo">✦</span>
          <span>NEXORA <span className="purple-text">AI</span></span>
        </div>

        <button className="new-chat-btn" onClick={handleNewChat}>
          <span>＋</span> New Chat
        </button>

        <button
          className="sidebar-search"
          onClick={() => {
            setSearchOpen((previous) => !previous);
            setSearchQuery("");
          }}
        >
          <span>⌕</span> Search Chats
        </button>

        {searchOpen && (
          <div className="sidebar-search-box">
            <input
              type="text"
              placeholder="Search your chats..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              autoFocus
            />
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSearchOpen(false);
              }}
              aria-label="Close chat search"
            >
              ×
            </button>
          </div>
        )}

        <div className="sidebar-menu">
          <p className="menu-heading">WORKSPACE</p>

          <button
            className={`menu-item ${activePage === "chat" ? "active" : ""}`}
            onClick={() => { setActivePage("chat"); setSidebarOpen(false); }}
          >
            <span>◷</span> Chat History
          </button>

          <div className="chat-history-list">
            {filteredChats.map((chat) => (
              <button
                key={chat.id}
                onContextMenu={(event) => {
                  event.preventDefault();
                  setChatMenu({
                    id: chat.id,
                    x: Math.min(event.clientX, window.innerWidth - 190),
                    y: Math.min(event.clientY, window.innerHeight - 250),
                  });
                }}
                className={`history-item ${
                  activeChatId === chat.id && activePage === "chat"
                    ? "active"
                    : ""
                }`}
                onClick={() => {
                  setActiveChatId(chat.id);
                  setChatMenu(null);
                  setMessage("");
                  setMode("chat");
                  setVideoMode("text");
                  setVideoFile(null);
                  setVideoPreview("");
                  setEditingMessageIndex(null);
                  removeChatImage();
                  setActivePage("chat");

                  if (fileInputRef.current) {
                    fileInputRef.current.value = "";
                  }
                }}
              >
                <span className="history-title">{chat.title}</span>
              </button>
            ))}

            {searchOpen && filteredChats.length === 0 && (
              <p className="no-search-results">No chats found.</p>
            )}
          </div>

          {chatMenu && (
            <div
              className="chat-context-menu"
              role="menu"
              style={{
                position: "fixed",
                left: chatMenu.x,
                top: chatMenu.y,
                zIndex: 10000,
              }}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => handleSaveChat(chatMenu.id)}
              >
                ☆ Save Chat
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleRenameChat(chatMenu.id);
                  setChatMenu(null);
                }}
              >
                ✎ Rename Chat
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => handlePinChat(chatMenu.id)}
              >
                {chatHistory.find((item) => item.id === chatMenu.id)?.pinned
                  ? "Unpin Chat"
                  : "Pin Chat"}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => handleShareChat(chatMenu.id)}
              >
                ↗ Share Conversation
              </button>

              <button
                type="button"
                role="menuitem"
                className="danger"
                onClick={() => handleDeleteChat(chatMenu.id)}
              >
                × Delete Chat
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => setChatMenu(null)}
              >
                Close
              </button>
            </div>
          )}

          <button
            className={`menu-item ${activePage === "explore" ? "active" : ""}`}
            onClick={() => { setActivePage("explore"); setSidebarOpen(false); }}
          >
            <span>✧</span> Explore AI Tools
          </button>

          <button
            className={`menu-item ${activePage === "saved" ? "active" : ""}`}
            onClick={() => { setActivePage("saved"); setSidebarOpen(false); }}
          >
            <span>▤</span> Saved Items
          </button>

          <button
            className={`menu-item ${activePage === "plans" ? "active" : ""}`}
            onClick={openPlans}
          >
            <span>✦</span> Upgrade Plan
          </button>
        </div>

        <div className="sidebar-bottom">
          <button
            className={`menu-item ${
              activePage === "settings" ? "active" : ""
            }`}
            onClick={() => { setActivePage("settings"); setSidebarOpen(false); }}
          >
            <span>⚙</span> Settings
          </button>

          <div className="profile-card">
            <div className="profile-avatar">
              {displayName.charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{displayName}</strong>
              <small>{user ? user.email : `${currentPlan} Plan`}</small>
            </div>

            <button
              className="profile-signout-btn"
              onClick={user ? handleSignOut : openSignIn}
              type="button"
            >
              {user ? "↪ Sign Out" : "→ Sign In"}
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN PAGE */}
      <main className="home-page">
        <header className="top-navbar">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen((previous) => !previous)}
            aria-label="Toggle sidebar"
          >
            ☰
          </button>
          <div className="brand">
            <div className="brand-icon">✦</div>
            <span>NEXORA</span>
            <span className="brand-ai">AI</span>
          </div>

          <div className="navbar-actions">
            <button className="upgrade-nav-btn" onClick={openPlans}>
              ✦ Upgrade Plan
            </button>

            <button
              className="login-btn"
              onClick={user ? handleSignOut : openSignIn}
            >
              {user ? "Sign Out" : "Sign In"}
            </button>
          </div>
        </header>

        {activePage === "plans" && renderPlansPage()}

        {/* EXPLORE AI TOOLS */}
        {activePage === "explore" && (
          <section className="explore-page">
            <div className="page-heading">
              <span className="page-tag">NEXORA WORKSPACE</span>
              <h1>Explore AI Tools</h1>
              <p>Discover powerful AI tools to bring your ideas to life.</p>
            </div>

            <div className="tools-grid">
              <div className="tool-card">
                <div className="tool-icon">✦</div>
                <h3>AI Chat</h3>
                <p>Ask questions, explore ideas and get intelligent answers.</p>
                <button
                  onClick={() => {
                    setMode("chat");
                    setActivePage("chat");
                  }}
                >
                  Open Chat →
                </button>
              </div>

              <div className="tool-card">
                <div className="tool-icon">▧</div>
                <h3>Image Generator</h3>
                <p>Transform your imagination into AI-generated images.</p>
                <button
                  onClick={() => {
                    setMode("image");
                    setActivePage("chat");
                  }}
                >
                  Create Image →
                </button>
              </div>

              <div className="tool-card">
                <div className="tool-icon">▶</div>
                <h3>Video Generator</h3>
                <p>Explore text-to-video and image-to-video creation.</p>
                <button
                  onClick={() => {
                    setMode("video");
                    setActivePage("chat");
                  }}
                >
                  Create Video →
                </button>
              </div>

              <div className="tool-card coming-soon">
                <div className="tool-icon">⌘</div>
                <h3>Code Assistant</h3>
                <p>Programming assistance and code explanations.</p>
                <span className="coming-label">Coming Soon</span>
              </div>

              <div className="tool-card coming-soon">
                <div className="tool-icon">✎</div>
                <h3>Writing Assistant</h3>
                <p>Writing support for ideas, drafts and content.</p>
                <span className="coming-label">Coming Soon</span>
              </div>
            </div>
          </section>
        )}

        {/* SAVED ITEMS */}
        {activePage === "saved" && (
          <section className="saved-page">
            <div className="page-heading">
              <span className="page-tag">YOUR COLLECTION</span>
              <h1>Saved Items</h1>
              <p>Your saved conversations and creations in one place.</p>
            </div>

            {savedItems.length === 0 ? (
              <div className="empty-saved">
                <div className="empty-saved-icon">▤</div>
                <h2>No saved items yet</h2>
                <p>Save messages, images or videos to find them here.</p>
              </div>
            ) : (
              <div className="saved-grid">
                {savedItems.map((item) => (
                  <div
                    className="saved-card"
                    key={item.id}
                    onClick={() => {
                      if (item.role === "chat" && item.chatId) {
                        setActiveChatId(item.chatId);
                        setActivePage("chat");
                      }
                    }}
                    style={{
                      cursor: item.role === "chat" ? "pointer" : "default",
                    }}
                  >
                    <div className="saved-card-top">
                      <span>
                        {item.role === "chat"
                          ? "Saved Conversation"
                          : item.role === "user"
                          ? "Your Message"
                          : "NEXORA"}
                      </span>

                      <button
                        className="remove-saved-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleRemoveSavedItem(item.id);
                        }}
                        title="Remove saved item"
                      >
                        ×
                      </button>
                    </div>

                    {item.content && <p>{item.content}</p>}

                    {item.image && (
                      <img
                        src={item.image}
                        alt="Saved AI creation"
                        className="saved-media"
                      />
                    )}

                    {item.video && (
                      <video
                        src={item.video}
                        controls
                        className="saved-media"
                      />
                    )}

                    <small>Saved on {item.savedAt}</small>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* SETTINGS */}
        {activePage === "settings" && (
          <section className="settings-page">
            <div className="page-heading">
              <span className="page-tag">PREFERENCES</span>
              <h1>Settings</h1>
              <p>Customize your NEXORA AI experience.</p>
            </div>

            <div className="settings-section">
              <div className="settings-section-heading">
                <span>◐</span>
                <div>
                  <h3>Appearance</h3>
                  <p>Choose how NEXORA looks on your device.</p>
                </div>
              </div>

              <div className="setting-row">
                <div>
                  <strong>Theme</strong>
                  <small>Switch between dark and light mode.</small>
                </div>
                <div className="theme-options">
                  <button
                    className={theme === "dark" ? "selected" : ""}
                    onClick={() => setTheme("dark")}
                  >
                    ☾ Dark
                  </button>
                  <button
                    className={theme === "light" ? "selected" : ""}
                    onClick={() => setTheme("light")}
                  >
                    ☀ Light
                  </button>
                </div>
              </div>
            </div>

            <div className="settings-section">
              <div className="settings-section-heading">
                <span>✎</span>
                <div>
                  <h3>Personalization</h3>
                  <p>Personalize your account display.</p>
                </div>
              </div>

              <div className="setting-row">
                <div>
                  <strong>Display Name</strong>
                  <small>This name appears in your sidebar.</small>
                </div>
                <div className="name-setting">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(event) => setNameInput(event.target.value)}
                    placeholder="Enter your name"
                    maxLength={30}
                  />
                  <button onClick={handleSaveName}>Save</button>
                </div>
              </div>
            </div>

            <div className="settings-section">
              <div className="settings-section-heading">
                <span>⌨</span>
                <div>
                  <h3>Chat Preferences</h3>
                  <p>Control how messages are entered.</p>
                </div>
              </div>

              <div className="setting-row">
                <div>
                  <strong>Enter to Send</strong>
                  <small>
                    When disabled, press Enter for a new line and use the
                    send button to submit.
                  </small>
                </div>
                <button
                  className={`toggle-switch ${enterToSend ? "enabled" : ""}`}
                  onClick={() => setEnterToSend((previous) => !previous)}
                  aria-label="Toggle Enter to Send"
                  aria-pressed={enterToSend}
                >
                  <span />
                </button>
              </div>
            </div>

            <div className="settings-section">
              <div className="settings-section-heading">
                <span>♫</span>
                <div>
                  <h3>Voice & Speech</h3>
                  <p>Customize how NEXORA reads AI responses aloud.</p>
                </div>
              </div>

              <div className="setting-row">
                <div>
                  <strong>AI Voice</strong>
                  <small>
                    Choose a male or female-sounding voice available on this device.
                  </small>
                </div>
                <div className="theme-options">
                  <button
                    type="button"
                    className={voiceGender === "male" ? "selected" : ""}
                    onClick={() => setVoiceGender("male")}
                  >
                    Male
                  </button>
                  <button
                    type="button"
                    className={voiceGender === "female" ? "selected" : ""}
                    onClick={() => setVoiceGender("female")}
                  >
                    Female
                  </button>
                </div>
              </div>

              <div className="setting-row">
                <div>
                  <strong>Automatic Spoken Replies</strong>
                  <small>
                    Automatically read each new text response from NEXORA.
                  </small>
                </div>
                <button
                  type="button"
                  className={`toggle-switch ${autoSpeak ? "enabled" : ""}`}
                  onClick={() => setAutoSpeak((previous) => !previous)}
                  aria-label="Toggle automatic spoken replies"
                  aria-pressed={autoSpeak}
                >
                  <span />
                </button>
              </div>

              <div className="setting-row">
                <div>
                  <strong>Available Browser Voices</strong>
                  <small>
                    {availableVoices.length
                      ? `${availableVoices.length} voice(s) detected on this device.`
                      : "No voices detected yet. Try refreshing the page."}
                  </small>
                </div>
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() => handleReadAloud("Hello! This is the NEXORA AI voice preview.")}
                >
                  Test Voice
                </button>
              </div>

              <div className="setting-row">
                <div>
                  <strong>Speech Playback</strong>
                  <small>
                    Stop any currently playing AI voice.
                  </small>
                </div>
                <button
                  type="button"
                  className="danger-btn"
                  onClick={handleStopSpeaking}
                >
                  Stop Speaking
                </button>
              </div>
            </div>

            <div className="settings-section danger-section">
              <div className="settings-section-heading">
                <span>▤</span>
                <div>
                  <h3>Data Management</h3>
                  <p>Manage your locally stored NEXORA data.</p>
                </div>
              </div>

              <div className="setting-row">
                <div>
                  <strong>Clear Chat History</strong>
                  <small>Remove all conversations from this browser.</small>
                </div>
                <button className="danger-btn" onClick={handleClearChats}>
                  Clear History
                </button>
              </div>

              <div className="setting-row">
                <div>
                  <strong>Clear Saved Items</strong>
                  <small>Remove all items from your saved collection.</small>
                </div>
                <button className="danger-btn" onClick={handleClearSaved}>
                  Clear Saved Items
                </button>
              </div>
            </div>

            <p className="settings-note">
              Your preferences and chat data are stored locally in this browser.
              Sign-in and plan selection are demo interfaces; real account
              authentication and payments are not connected.
            </p>
          </section>
        )}

        {/* CHAT PAGE */}
        {activePage === "chat" && (
          <>
            {messages.length === 0 ? (
              <section className="welcome-section">
                <div className="ai-orb">
                  <div className="orb-core"></div>
                </div>

                <h1>
                  Hello,<span>I'm NEXORA.</span>
                </h1>

                <p className="welcome-description">
                  Your intelligent companion for ideas, creativity, learning
                  and discovery.
                </p>

                {renderPromptBox()}

                <div className="suggestion-grid">
                  <button
                    className="suggestion-card"
                    onClick={() => {
                      setMode("chat");
                      setMessage("Help me brainstorm creative ideas about: ");
                    }}
                  >
                    <span className="suggestion-icon">✧</span>
                    <span>Explore Ideas</span>
                    <small>Brainstorm Something New</small>
                  </button>

                  <button
                    className="suggestion-card"
                    onClick={() => {
                      setMode("chat");
                      setMessage("Solve this math problem step by step: ");
                    }}
                  >
                    <span className="suggestion-icon">⌘</span>
                    <span>Solve a Problem</span>
                    <small>Maths, Physics, Logic</small>
                  </button>

                  <button
                    className="suggestion-card"
                    onClick={() => setMode("image")}
                  >
                    <span className="suggestion-icon">◈</span>
                    <span>Create an Image</span>
                    <small>Turn Ideas Into Visuals</small>
                  </button>

                  <button
                    className="suggestion-card"
                    onClick={() => setMode("video")}
                  >
                    <span className="suggestion-icon">▶</span>
                    <span>Create a Video</span>
                    <small>Turn Prompts Into Videos</small>
                  </button>
                </div>
              </section>
            ) : (
              <section className="chat-screen">
                <div className="chat-messages">
                  {messages.map((msg, index) => (
                    <div
                      key={index}
                      className={
                        msg.role === "user"
                          ? "user-message"
                          : "assistant-message"
                      }
                    >
                      {msg.role === "assistant" ? (
                        <div className="markdown-content">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm, remarkMath]}
                            rehypePlugins={[rehypeKatex]}
                          >
                            {msg.content || ""}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        msg.content
                      )}

                      {msg.uploadedImage && (
                        <div className="uploaded-chat-image">
                          <img
                            src={msg.uploadedImage}
                            alt="Uploaded to NEXORA"
                          />
                        </div>
                      )}

                      {msg.image && (
                        <div className="generated-image">
                          <div className="generated-image-toolbar">
                            <button
                              type="button"
                              className="generated-image-action"
                              onClick={() => handleEditGeneratedImage(index)}
                              title="Edit image prompt"
                              aria-label="Edit image prompt"
                            >
                              <span aria-hidden="true">✎</span>
                            </button>
                            <button
                              type="button"
                              className="generated-image-action"
                              onClick={() => handleDownloadImage(msg.image)}
                              title="Download image"
                              aria-label="Download image"
                            >
                              <span aria-hidden="true">↓</span>
                            </button>
                            <button
                              type="button"
                              className="generated-image-action"
                              onClick={() =>
                                handleSaveItem({
                                  content: msg.content || "Generated image",
                                  image: msg.image,
                                  role: msg.role,
                                })
                              }
                              title="Save image"
                              aria-label="Save image"
                            >
                              <span aria-hidden="true">♡</span>
                            </button>
                          </div>
                          <img
                            src={msg.image}
                            alt="AI generated by NEXORA"
                          />
                        </div>
                      )}

                      {msg.video && (
                        <div className="generated-video">
                          <video
                            src={msg.video}
                            controls
                            playsInline
                            style={{
                              display: "block",
                              width: "100%",
                              maxWidth: "600px",
                              borderRadius: "12px",
                              marginTop: "12px",
                            }}
                          />
                          <a
                            href={msg.video}
                            target="_blank"
                            rel="noreferrer"
                            download="nexora-video.mp4"
                          >
                            Download Video
                          </a>
                        </div>
                      )}

                      <div className="message-actions">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.content)}
                          title="Copy message"
                        >
                          <i className="fa-regular fa-copy"></i>
                          Copy
                        </button>

                        {msg.role === "user" && (
                          <button
                            type="button"
                            onClick={() => handleEditMessage(msg, index)}
                            title="Edit message"
                          >
                            <i className="fa-solid fa-pen"></i>
                            Edit
                          </button>
                        )}

                        {msg.role === "assistant" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReadAloud(msg.content)}
                              title="Read this AI message aloud"
                            >
                              ♫ Read Aloud
                            </button>
                            <button
                              type="button"
                              onClick={handleStopSpeaking}
                              title="Stop spoken audio"
                              disabled={!isSpeaking}
                            >
                              ■ Stop Speaking
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRegenerate(index)}
                            disabled={isLoading}
                            title="Regenerate response"
                          >
                            ↻ Regenerate
                          </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}

                  {isLoading && (
                    <div className="assistant-message">
                      {loadingText}
                    </div>
                  )}
                </div>

                {renderPromptBox()}
              </section>
            )}
          </>
        )}

        {notice && (
          <div className="nexora-notice" role="status">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice("")}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        )}

        {/* SIGN IN / SIGN UP MODAL */}
        {showSignIn && (
          <div
            className="signin-overlay"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setShowSignIn(false);
              }
            }}
          >
            <div className="signin-modal">
              <button
                className="signin-close"
                onClick={() => setShowSignIn(false)}
                type="button"
              >
                ×
              </button>

              <div className="signin-logo">✦</div>

              <h2>{isSignUp ? "Create Account" : "Welcome Back"}</h2>

              <p className="signin-subtitle">
                {isSignUp
                  ? "Create your NEXORA account."
                  : "Sign in to continue with NEXORA AI."}
              </p>

              <form onSubmit={handleSignIn}>
                {isSignUp && (
                  <div className="signin-field">
                    <label>Your Name</label>
                    <input
                      type="text"
                      placeholder="Enter your name"
                      value={signInName}
                      onChange={(event) => setSignInName(event.target.value)}
                      required
                    />
                  </div>
                )}

                <div className="signin-field">
                  <label>Email Address</label>
                  <input
                    type="email"
                    placeholder="Enter your email"
                    value={signInEmail}
                    onChange={(event) => setSignInEmail(event.target.value)}
                    required
                  />
                </div>

                <div className="signin-field">
                  <label>Password</label>

                  <div className="password-input-wrapper">
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={signInPassword}
                      onChange={(event) =>
                        setSignInPassword(event.target.value)
                      }
                      minLength={6}
                      required
                    />

                    <button
                      type="button"
                      className="show-password-btn"
                      onClick={() =>
                        setShowPassword((previous) => !previous)
                      }
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <button type="submit" className="signin-submit-btn">
                  {isSignUp ? "Create Account" : "Sign In"}
                </button>
              </form>

              <div className="signin-divider">
                <span></span>
                <small>OR</small>
                <span></span>
              </div>

              <button
                className="google-signin-btn"
                onClick={handleGoogleSignIn}
                type="button"
              >
                <span>G</span> Continue with Google
              </button>

              <p className="signin-switch">
                {isSignUp
                  ? "Already have an account?"
                  : "Don't have an account?"}

                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp((previous) => !previous);
                    setSignInName("");
                    setSignInEmail("");
                    setSignInPassword("");
                  }}
                >
                  {isSignUp ? "Sign In" : "Sign Up"}
                </button>
              </p>

              <p className="signin-demo-note">
                Demo authentication — real account verification is not
                configured.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;