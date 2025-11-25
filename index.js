import { GoogleGenAI, Modality, Type } from "https://aistudiocdn.com/@google/genai@^1.29.0";

const FEATURES = {
  CHAT: { name: 'Sohbet' },
  IMAGE_UNDERSTANDING: { name: 'Görsel Anlama' },
  IMAGE_GENERATION: { name: 'Görsel Oluşturma' },
  IMAGE_EDITING: { name: 'Görsel Düzenleme' },
  IMAGE_MIXING: { name: 'Görsel Birleştirme' },
  VIDEO_UNDERSTANDING: { name: 'Video Anlama' },
  VIDEO_GENERATION: { name: 'Video Oluşturma' },
  AUDIO_TRANSCRIPTION: { name: 'Ses Deşifre' },
  LIVE_CONVERSATION: { name: 'Canlı Konuşma' },
  COMPLEX_REASONING: { name: 'Karmaşık Akıl Yürütme' },
  LOW_LATENCY: { name: 'Düşük Gecikme' },
  GROUNDED_SEARCH: { name: 'Destekli Arama' },
  GROUNDED_MAPS: { name: 'Haritalar' },
};

let activeFeature = null;
// Load API Key from local storage for standalone website usage
let GEMINI_API_KEY = localStorage.getItem('gemini_api_key') || null;

// --- UTILITY FUNCTIONS ---
const fileToBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = (error) => reject(error);
});

const blobToBase64 = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
});

const createSpinner = (className = 'w-6 h-6') => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute('class', `animate-spin ${className}`);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.innerHTML = `
      <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
      <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    `;
    return svg;
};

// --- DOM MANIPULATION ---
const showView = (featureKey) => {
    document.querySelectorAll('.feature-view').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.sidebar-button').forEach(btn => btn.classList.remove('bg-blue-600', 'text-white', 'shadow-md'));

    const viewId = `view-${featureKey || 'WELCOME'}`;
    const view = document.getElementById(viewId);
    if (view) {
        view.classList.add('active');
    }
    
    if (featureKey) {
        const button = document.querySelector(`.sidebar-button[data-feature="${featureKey}"]`);
        if (button) {
            button.classList.add('bg-blue-600', 'text-white', 'shadow-md');
        }
    }
    
    activeFeature = featureKey;

    if (window.innerWidth < 768) {
        document.getElementById('sidebar').classList.add('-translate-x-full');
        document.getElementById('sidebar-overlay').classList.add('opacity-0', 'pointer-events-none');
    }
};

const handleApiError = (e, errorContainer, featureKey = null) => {
    console.error(e);
    let errorMessage = `Bir hata oluştu: ${e.message}`;
    if (e.message?.includes("API key") || e.status === 403) {
        errorMessage = "API Anahtarı geçersiz veya eksik. Lütfen anahtarınızı kontrol edin.";
        showApiKeySelector(true);
    }
    errorContainer.textContent = errorMessage;
    errorContainer.classList.remove('hidden');
};


// --- API KEY SELECTOR LOGIC ---
const showApiKeySelector = async (forceShow = false) => {
    const mainContent = document.querySelector('.p-4.sm\\:p-6.lg\\:p-8');
    
    if (!forceShow && GEMINI_API_KEY) {
        return true;
    }

    // Remove existing selector if any
    const existingSelector = document.getElementById('api-key-selector');
    if (existingSelector) return false;

    // Hide active feature view
    document.querySelectorAll('.feature-view').forEach(v => v.classList.remove('active'));
    
    // Check if we are in AI Studio environment (optional, for convenience)
    if (window.aistudio && !GEMINI_API_KEY) {
        try {
             if (await window.aistudio.hasSelectedApiKey()) {
                 // In a real scenario, we might not be able to extract the key from window.aistudio 
                 // to a variable for client-side use if it relies on backend proxy, 
                 // but for this template we assume direct API access.
                 // We'll proceed to manual input to be safe for "website" usage.
             }
        } catch(e) { console.log("AI Studio check failed", e); }
    }

    const selectorDiv = document.createElement('div');
    selectorDiv.id = 'api-key-selector';
    selectorDiv.className = "flex flex-col items-center justify-center h-full text-center p-4";
    selectorDiv.innerHTML = `
        <div class="max-w-md p-8 bg-gray-800 rounded-lg shadow-lg border border-gray-700">
            <h2 class="text-2xl font-bold mb-4 text-white">API Anahtarı Gerekli</h2>
            <p class="mb-6 text-gray-300">
                Bu uygulamayı web sitesi olarak kullanmak için Gemini API anahtarınızı giriniz.
                <br><span class="text-xs text-gray-500">Anahtar tarayıcınızın yerel depolama alanında saklanacaktır.</span>
            </p>
            <input type="password" id="manual-api-key" class="w-full bg-gray-700 text-white rounded-lg p-3 mb-4 focus:ring-2 focus:ring-blue-500 outline-none border border-gray-600" placeholder="API Anahtarınızı buraya yapıştırın..." />
            <button id="save-api-key-btn" class="w-full px-6 py-3 text-lg font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-500/50 transition-transform transform hover:scale-105">
                Kaydet ve Başla
            </button>
            <p class="mt-4 text-xs text-gray-400">
                Anahtar almak için: <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" class="text-blue-400 hover:underline">Google AI Studio</a>
            </p>
        </div>`;
    mainContent.appendChild(selectorDiv);

    return new Promise((resolve) => {
        document.getElementById('save-api-key-btn').addEventListener('click', () => {
            const input = document.getElementById('manual-api-key');
            const key = input.value.trim();
            if (key) {
                GEMINI_API_KEY = key;
                localStorage.setItem('gemini_api_key', key);
                selectorDiv.remove();
                if (activeFeature) {
                    showView(activeFeature);
                } else {
                    showView('WELCOME');
                }
                resolve(true);
            } else {
                input.classList.add('border-red-500');
            }
        });
    });
};

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', async () => {
    const viewsContainer = document.getElementById('feature-views-container');

    for (const key in FEATURES) {
        const template = document.getElementById(`template-${key}`);
        if (template) {
            const view = document.createElement('div');
            view.id = `view-${key}`;
            view.className = 'feature-view h-full';
            view.innerHTML = template.innerHTML;
            viewsContainer.appendChild(view);
        }
    }
    
    document.querySelectorAll('.sidebar-button').forEach(button => {
        button.addEventListener('click', async () => {
            const featureKey = button.dataset.feature;
            if (!GEMINI_API_KEY) {
                await showApiKeySelector();
            }
            if (GEMINI_API_KEY) {
                showView(featureKey);
            }
        });
    });

    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    document.getElementById('sidebar-open-btn').addEventListener('click', () => {
        sidebar.classList.remove('-translate-x-full');
        overlay.classList.remove('opacity-0', 'pointer-events-none');
    });
    document.getElementById('sidebar-close-btn').addEventListener('click', () => {
        sidebar.classList.add('-translate-x-full');
        overlay.classList.add('opacity-0', 'pointer-events-none');
    });
    overlay.addEventListener('click', () => {
        sidebar.classList.add('-translate-x-full');
        overlay.classList.add('opacity-0', 'pointer-events-none');
    });

    // Check API Key on load
    if (!GEMINI_API_KEY) {
        showApiKeySelector();
    } else {
        initAllFeatures();
    }
});

// --- FEATURE INITIALIZATION ---
function initAllFeatures() {
    initChat();
    initImageUnderstanding();
    initImageGeneration();
    initImageEditing();
    initImageMixing();
    initVideoUnderstanding();
    initVideoGeneration();
    initAudioTranscription();
    initLiveConversation();
    initComplexReasoning();
    initLowLatency();
    initGroundedSearch();
    initGroundedMaps();
}

function initChat() {
    const view = document.getElementById('view-CHAT');
    if (!view) return;
    
    const sendButton = view.querySelector('#chat-send-btn');
    const promptInput = view.querySelector('#chat-prompt');
    const messagesContainer = view.querySelector('#chat-messages');
    const errorContainer = view.querySelector('#chat-error');
    
    let messages = [];
    let isLoading = false;
    
    const handleSendMessage = async () => {
        const prompt = promptInput.value.trim();
        if (!prompt || isLoading) return;

        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        isLoading = true;
        sendButton.disabled = true;
        sendButton.innerHTML = '';
        sendButton.appendChild(createSpinner());

        const userMessage = { role: 'user', parts: [{ text: prompt }] };
        messages.push(userMessage);
        
        const userMessageDiv = document.createElement('div');
        userMessageDiv.className = 'flex justify-end';
        userMessageDiv.innerHTML = `<div class="max-w-xl p-4 rounded-2xl bg-blue-600 text-white rounded-br-none"><div class="prose prose-invert max-w-none">${marked.parse(prompt)}</div></div>`;
        messagesContainer.appendChild(userMessageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
        
        promptInput.value = '';
        errorContainer.classList.add('hidden');

        try {
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            const result = await ai.models.generateContentStream({
                model: 'gemini-2.5-flash',
                contents: messages,
            });

            let modelResponse = '';
            const modelMessageDiv = document.createElement('div');
            modelMessageDiv.className = 'flex justify-start';
            modelMessageDiv.innerHTML = `<div class="max-w-xl p-4 rounded-2xl bg-gray-700 text-gray-200 rounded-bl-none"><div class="prose prose-invert max-w-none model-content"></div></div>`;
            messagesContainer.appendChild(modelMessageDiv);
            const modelContent = modelMessageDiv.querySelector('.model-content');

            for await (const chunk of result) {
                modelResponse += chunk.text;
                modelContent.innerHTML = marked.parse(modelResponse);
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }
            messages.push({ role: 'model', parts: [{ text: modelResponse }] });

        } catch (e) {
            handleApiError(e, errorContainer);
        } finally {
            isLoading = false;
            sendButton.disabled = false;
            sendButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-6 h-6"><path stroke-linecap="round" stroke-linejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"></path></svg>`;
        }
    };
    
    sendButton.addEventListener('click', handleSendMessage);
    promptInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    });
}

function initImageUnderstanding() {
    const view = document.getElementById('view-IMAGE_UNDERSTANDING');
    if (!view) return;
    
    const fileInput = view.querySelector('#iu-file-input');
    const imagePreview = view.querySelector('#iu-image-preview');
    const promptInput = view.querySelector('#iu-prompt');
    const analyzeButton = view.querySelector('#iu-analyze-btn');
    const resultContainer = view.querySelector('#iu-result');
    const errorContainer = view.querySelector('#iu-error');
    let imageFile = null;
    
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            imageFile = file;
            const reader = new FileReader();
            reader.onloadend = () => {
                imagePreview.innerHTML = `<img src="${reader.result}" class="max-h-full max-w-full rounded-md object-contain" alt="Görsel önizlemesi"/>`;
            };
            reader.readAsDataURL(file);
        }
    });

    analyzeButton.addEventListener('click', async () => {
        if (!imageFile || !promptInput.value.trim()) {
            errorContainer.textContent = 'Lütfen bir görsel yükleyin ve bir istem girin.';
            errorContainer.classList.remove('hidden');
            return;
        }
        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        analyzeButton.disabled = true;
        analyzeButton.innerHTML = '';
        analyzeButton.appendChild(createSpinner());
        resultContainer.innerHTML = '';
        resultContainer.appendChild(createSpinner());
        errorContainer.classList.add('hidden');

        try {
            const base64Image = await fileToBase64(imageFile);
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: {
                    parts: [
                        { inlineData: { mimeType: imageFile.type, data: base64Image } },
                        { text: promptInput.value },
                    ],
                },
            });
            resultContainer.innerHTML = marked.parse(response.text);
        } catch (e) {
            handleApiError(e, errorContainer);
            resultContainer.innerHTML = '<p>Analiz sırasında bir hata oluştu.</p>';
        } finally {
            analyzeButton.disabled = false;
            analyzeButton.textContent = 'Görseli Analiz Et';
        }
    });
}

function initImageGeneration() {
    const view = document.getElementById('view-IMAGE_GENERATION');
    if (!view) return;

    const promptInput = view.querySelector('#ig-prompt');
    const generateButton = view.querySelector('#ig-generate-btn');
    const imageContainer = view.querySelector('#ig-image-container');
    const errorContainer = view.querySelector('#ig-error');
    let aspectRatio = '1:1';

    view.querySelectorAll('.aspect-ratio-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            aspectRatio = btn.dataset.ratio;
            view.querySelectorAll('.aspect-ratio-btn').forEach(b => {
                b.classList.remove('bg-blue-600');
                b.classList.add('bg-gray-600');
            });
            btn.classList.remove('bg-gray-600');
            btn.classList.add('bg-blue-600');
        });
    });

    generateButton.addEventListener('click', async () => {
        if (!promptInput.value.trim()) {
            errorContainer.textContent = 'Lütfen bir istem girin.';
            errorContainer.classList.remove('hidden');
            return;
        }
        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        generateButton.disabled = true;
        generateButton.innerHTML = '';
        generateButton.appendChild(createSpinner());
        imageContainer.innerHTML = '';
        imageContainer.appendChild(createSpinner('w-12 h-12'));
        errorContainer.classList.add('hidden');
        
        try {
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            const response = await ai.models.generateImages({
                model: 'imagen-4.0-generate-001',
                prompt: promptInput.value,
                config: {
                    numberOfImages: 1,
                    outputMimeType: 'image/jpeg',
                    aspectRatio,
                },
            });
            const base64ImageBytes = response.generatedImages[0].image.imageBytes;
            const imageUrl = `data:image/jpeg;base64,${base64ImageBytes}`;
            imageContainer.innerHTML = `<img src="${imageUrl}" class="max-h-full max-w-full rounded-md shadow-lg" alt="Oluşturulan görsel"/>`;
        } catch (e) {
            handleApiError(e, errorContainer);
            imageContainer.innerHTML = '<p>Oluşturulan görseliniz burada görünecektir.</p>';
        } finally {
            generateButton.disabled = false;
            generateButton.textContent = 'Görsel Oluştur';
        }
    });
}

function initImageEditing() {
    const view = document.getElementById('view-IMAGE_EDITING');
    if (!view) return;
    
    const fileInput = view.querySelector('#ie-file-input');
    const imagePreview = view.querySelector('#ie-image-preview');
    const promptInput = view.querySelector('#ie-prompt');
    const editButton = view.querySelector('#ie-edit-btn');
    const resultContainer = view.querySelector('#ie-result-container');
    const errorContainer = view.querySelector('#ie-error');
    let imageFile = null;

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            imageFile = file;
            const reader = new FileReader();
            reader.onloadend = () => {
                imagePreview.innerHTML = `<img src="${reader.result}" class="max-h-full max-w-full rounded-md object-contain" alt="Düzenlenecek görsel"/>`;
            };
            reader.readAsDataURL(file);
        }
    });

    editButton.addEventListener('click', async () => {
        if (!imageFile || !promptInput.value.trim()) {
            errorContainer.textContent = 'Lütfen düzenlemek için bir görsel ve bir istem girin.';
            errorContainer.classList.remove('hidden');
            return;
        }
        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        editButton.disabled = true;
        editButton.innerHTML = '';
        editButton.appendChild(createSpinner());
        resultContainer.innerHTML = '';
        resultContainer.appendChild(createSpinner('w-12 h-12'));
        errorContainer.classList.add('hidden');

        try {
            const base64Image = await fileToBase64(imageFile);
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: {
                    parts: [
                        { inlineData: { data: base64Image, mimeType: imageFile.type } },
                        { text: promptInput.value },
                    ],
                },
                config: {
                    responseModalities: [Modality.IMAGE],
                },
            });
            
            const imagePart = response.candidates[0].content.parts.find(part => part.inlineData);
            if (imagePart) {
                const base64ImageBytes = imagePart.inlineData.data;
                const imageUrl = `data:${imagePart.inlineData.mimeType};base64,${base64ImageBytes}`;
                resultContainer.innerHTML = `<img src="${imageUrl}" class="max-h-full max-w-full rounded-md shadow-lg" alt="Düzenlenmiş görsel"/>`;
            } else {
                throw new Error("Modelden bir görsel yanıtı alınamadı.");
            }
        } catch (e) {
            handleApiError(e, errorContainer);
            resultContainer.innerHTML = '<p>Sonuç burada görünecektir.</p>';
        } finally {
            editButton.disabled = false;
            editButton.textContent = 'Görseli Düzenle';
        }
    });
}

function initImageMixing() {
    const view = document.getElementById('view-IMAGE_MIXING');
    if (!view) return;

    const fileInput1 = view.querySelector('#im-file-input-1');
    const imagePreview1 = view.querySelector('#im-image-preview-1');
    const fileInput2 = view.querySelector('#im-file-input-2');
    const imagePreview2 = view.querySelector('#im-image-preview-2');
    const promptInput = view.querySelector('#im-prompt');
    const generateButton = view.querySelector('#im-generate-btn');
    const resultContainer = view.querySelector('#im-result-container');
    const errorContainer = view.querySelector('#im-error');
    
    let imageFile1 = null;
    let imageFile2 = null;

    const setupFileInput = (input, preview, setFile) => {
        input.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                setFile(file);
                const reader = new FileReader();
                reader.onloadend = () => {
                    preview.innerHTML = `<img src="${reader.result}" class="max-h-full max-w-full rounded-md object-contain" alt="Yüklenen görsel"/>`;
                };
                reader.readAsDataURL(file);
            }
        });
    };

    setupFileInput(fileInput1, imagePreview1, (f) => imageFile1 = f);
    setupFileInput(fileInput2, imagePreview2, (f) => imageFile2 = f);

    generateButton.addEventListener('click', async () => {
        if (!imageFile1 || !imageFile2 || !promptInput.value.trim()) {
            errorContainer.textContent = 'Lütfen iki görsel yükleyin ve bir istem girin.';
            errorContainer.classList.remove('hidden');
            return;
        }
        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        generateButton.disabled = true;
        generateButton.innerHTML = '';
        generateButton.appendChild(createSpinner());
        resultContainer.innerHTML = '';
        resultContainer.appendChild(createSpinner('w-12 h-12'));
        errorContainer.classList.add('hidden');

        try {
            const base64Image1 = await fileToBase64(imageFile1);
            const base64Image2 = await fileToBase64(imageFile2);
            
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash-image',
                contents: {
                    parts: [
                        { text: promptInput.value },
                        { inlineData: { data: base64Image1, mimeType: imageFile1.type } },
                        { inlineData: { data: base64Image2, mimeType: imageFile2.type } },
                    ],
                },
                config: {
                    responseModalities: [Modality.IMAGE],
                },
            });

            const imagePart = response.candidates[0].content.parts.find(part => part.inlineData);
            if (imagePart) {
                const base64ImageBytes = imagePart.inlineData.data;
                const imageUrl = `data:${imagePart.inlineData.mimeType};base64,${base64ImageBytes}`;
                resultContainer.innerHTML = `<img src="${imageUrl}" class="max-h-full max-w-full rounded-md shadow-lg" alt="Birleştirilen görsel"/>`;
            } else {
                 // Fallback if no image generated (maybe text response explaining why)
                 resultContainer.innerHTML = `<div class="prose prose-invert max-w-none text-white">${marked.parse(response.text || "Görsel oluşturulamadı.")}</div>`;
            }
        } catch (e) {
            handleApiError(e, errorContainer);
            resultContainer.innerHTML = '<p>Birleştirilen görsel burada görünecektir.</p>';
        } finally {
            generateButton.disabled = false;
            generateButton.textContent = 'Oluştur';
        }
    });
}

function initVideoUnderstanding() {
     const view = document.getElementById('view-VIDEO_UNDERSTANDING');
    if (!view) return;

    const fileInput = view.querySelector('#vu-file-input');
    const videoPreview = view.querySelector('#vu-video-preview');
    const promptInput = view.querySelector('#vu-prompt');
    const analyzeButton = view.querySelector('#vu-analyze-btn');
    const resultContainer = view.querySelector('#vu-result');
    const errorContainer = view.querySelector('#vu-error');
    let videoFile = null;

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            videoFile = file;
            const reader = new FileReader();
            reader.onloadend = () => {
                videoPreview.innerHTML = `<video src="${reader.result}" class="max-h-full max-w-full rounded-md" controls></video>`;
            };
            reader.readAsDataURL(file);
        }
    });

    analyzeButton.addEventListener('click', async () => {
        if (!videoFile || !promptInput.value.trim()) {
            errorContainer.textContent = 'Lütfen bir video yükleyin ve bir istem girin.';
            errorContainer.classList.remove('hidden');
            return;
        }
        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        analyzeButton.disabled = true;
        analyzeButton.innerHTML = 'Kareler Çıkarılıyor...';
        resultContainer.innerHTML = '';
        resultContainer.appendChild(createSpinner());
        errorContainer.classList.add('hidden');

        try {
            const frames = await extractFramesFromVideo(videoFile, 8);
            
            analyzeButton.innerHTML = 'Analiz Ediliyor...';

            const imageParts = frames.map(frame => ({
                inlineData: {
                    mimeType: 'image/jpeg',
                    data: frame.split(',')[1]
                }
            }));

            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: { parts: [...imageParts, { text: promptInput.value }] },
            });
            resultContainer.innerHTML = marked.parse(response.text);

        } catch (e) {
            handleApiError(e, errorContainer);
            resultContainer.innerHTML = '<p>Video analizi sırasında bir hata oluştu.</p>';
        } finally {
            analyzeButton.disabled = false;
            analyzeButton.textContent = 'Videoyu Analiz Et';
        }
    });

    function extractFramesFromVideo(file, frameCount) {
        return new Promise((resolve, reject) => {
            const video = document.createElement('video');
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const frames = [];
            
            video.src = URL.createObjectURL(file);
            video.muted = true;

            video.onloadedmetadata = () => {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                const interval = video.duration / frameCount;
                let currentTime = 0;

                const captureFrame = () => {
                    if (currentTime > video.duration) {
                        resolve(frames);
                        URL.revokeObjectURL(video.src);
                        return;
                    }
                    video.currentTime = currentTime;
                };
                
                video.onseeked = () => {
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    frames.push(canvas.toDataURL('image/jpeg'));
                    currentTime += interval;
                    captureFrame();
                };
                
                captureFrame();
            };
            
            video.onerror = (e) => {
                reject(new Error("Video dosyası yüklenemedi veya bozuk."));
                URL.revokeObjectURL(video.src);
            };

            video.play().catch(e => {
                // Play is not required for seeking, but some browsers might behave better with it.
                // We can ignore the error if autoplay is blocked.
            });
        });
    }
}

function initVideoGeneration() {
    const view = document.getElementById('view-VIDEO_GENERATION');
    if (!view) return;
    
    const promptInput = view.querySelector('#vg-prompt');
    const generateButton = view.querySelector('#vg-generate-btn');
    const videoContainer = view.querySelector('#vg-video-container');
    const errorContainer = view.querySelector('#vg-error');
    const loadingMessageP = view.querySelector('#vg-loading-message');

    generateButton.addEventListener('click', async () => {
        if (!promptInput.value.trim()) {
            errorContainer.textContent = 'Lütfen bir istem girin.';
            errorContainer.classList.remove('hidden');
            return;
        }
        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        generateButton.disabled = true;
        generateButton.innerHTML = '';
        generateButton.appendChild(createSpinner());
        videoContainer.innerHTML = '';
        videoContainer.appendChild(createSpinner('w-12 h-12'));
        loadingMessageP.classList.remove('hidden');
        errorContainer.classList.add('hidden');

        try {
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            let operation = await ai.models.generateVideos({
                model: 'veo-3.1-fast-generate-preview',
                prompt: promptInput.value,
                config: { numberOfVideos: 1, resolution: '720p', aspectRatio: '16:9' }
            });

            while (!operation.done) {
                await new Promise(resolve => setTimeout(resolve, 10000));
                operation = await ai.operations.getVideosOperation({ operation });
            }

            const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
            if (!downloadLink) throw new Error("Video bağlantısı bulunamadı.");

            const videoResponse = await fetch(`${downloadLink}&key=${GEMINI_API_KEY}`);
            if (!videoResponse.ok) {
                const errorText = await videoResponse.text();
                throw new Error(`Video indirilemedi: ${errorText}`);
            }
            const videoBlob = await videoResponse.blob();
            const videoUrl = URL.createObjectURL(videoBlob);
            videoContainer.innerHTML = `<video src="${videoUrl}" controls autoplay loop class="max-h-full max-w-full rounded-md shadow-lg"></video>`;

        } catch (e) {
            handleApiError(e, errorContainer, 'VIDEO_GENERATION');
            videoContainer.innerHTML = '<p>Oluşturulan videonuz burada görünecektir.</p>';
        } finally {
            generateButton.disabled = false;
            generateButton.textContent = 'Video Oluştur';
            loadingMessageP.classList.add('hidden');
        }
    });
}

function initAudioTranscription() {
    const view = document.getElementById('view-AUDIO_TRANSCRIPTION');
    if (!view) return;

    const fileInput = view.querySelector('#at-file-input');
    const fileNameEl = view.querySelector('#at-file-name');
    const transcribeButton = view.querySelector('#at-transcribe-btn');
    const resultContainer = view.querySelector('#at-result');
    const errorContainer = view.querySelector('#at-error');
    let audioFile = null;

    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            audioFile = file;
            fileNameEl.textContent = file.name;
        }
    });

    transcribeButton.addEventListener('click', async () => {
        if (!audioFile) {
            errorContainer.textContent = 'Lütfen deşifre edilecek bir ses dosyası seçin.';
            errorContainer.classList.remove('hidden');
            return;
        }
        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        transcribeButton.disabled = true;
        transcribeButton.innerHTML = '';
        transcribeButton.appendChild(createSpinner());
        resultContainer.innerHTML = '';
        resultContainer.appendChild(createSpinner());
        errorContainer.classList.add('hidden');

        try {
            const base64Audio = await fileToBase64(audioFile);
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: {
                    parts: [
                        { inlineData: { mimeType: audioFile.type, data: base64Audio } },
                        { text: "Transcribe the following audio:" },
                    ],
                },
            });
            resultContainer.innerHTML = `<p>${response.text}</p>`;
        } catch (e) {
            handleApiError(e, errorContainer);
            resultContainer.innerHTML = '<p>Deşifre metni burada görünecektir.</p>';
        } finally {
            transcribeButton.disabled = false;
            transcribeButton.textContent = 'Deşifre Et';
        }
    });
}

// --- Live Conversation Feature ---
function initLiveConversation() {
    const view = document.getElementById('view-LIVE_CONVERSATION');
    if (!view) return;

    const startBtn = view.querySelector('#lc-start-btn');
    const stopBtn = view.querySelector('#lc-stop-btn');
    const statusEl = view.querySelector('#lc-status');
    const transcriptionEl = view.querySelector('#lc-transcription');
    const errorEl = view.querySelector('#lc-error');

    let sessionPromise = null;
    let stream = null;
    let inputAudioContext = null;
    let outputAudioContext = null;
    let scriptProcessor = null;
    let mediaStreamSource = null;

    startBtn.addEventListener('click', startConversation);
    stopBtn.addEventListener('click', stopConversation);
    
    // Live API Specific Helpers
    function encode(bytes) {
        let binary = '';
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
    }
    function decode(base64) {
        const binaryString = atob(base64);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }
        return bytes;
    }
    async function decodeAudioData(data, ctx, sampleRate, numChannels) {
        const dataInt16 = new Int16Array(data.buffer);
        const frameCount = dataInt16.length / numChannels;
        const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
        for (let channel = 0; channel < numChannels; channel++) {
            const channelData = buffer.getChannelData(channel);
            for (let i = 0; i < frameCount; i++) {
                channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
            }
        }
        return buffer;
    }

    async function startConversation() {
        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        startBtn.disabled = true;
        stopBtn.disabled = false;
        errorEl.classList.add('hidden');
        statusEl.innerHTML = `<span class="w-3 h-3 rounded-full bg-yellow-500 animate-pulse"></span><p>Başlatılıyor...</p>`;

        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            inputAudioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
            outputAudioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
            
            let nextStartTime = 0;
            let currentInputTranscription = '';
            let currentOutputTranscription = '';
            
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                config: {
                    responseModalities: [Modality.AUDIO],
                    inputAudioTranscription: {},
                    outputAudioTranscription: {},
                },
                callbacks: {
                    onopen: () => {
                        statusEl.innerHTML = `<span class="w-3 h-3 rounded-full bg-green-500"></span><p>Bağlandı. Lütfen konuşun.</p>`;
                        mediaStreamSource = inputAudioContext.createMediaStreamSource(stream);
                        scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
                        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const l = inputData.length;
                            const int16 = new Int16Array(l);
                            for (let i = 0; i < l; i++) {
                                int16[i] = inputData[i] * 32768;
                            }
                            const pcmBlob = { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
                            sessionPromise.then((session) => session.sendRealtimeInput({ media: pcmBlob }));
                        };
                        mediaStreamSource.connect(scriptProcessor);
                        scriptProcessor.connect(inputAudioContext.destination);
                    },
                    onmessage: async (message) => {
                        if (message.serverContent?.inputTranscription) {
                            currentInputTranscription += message.serverContent.inputTranscription.text;
                        }
                        if (message.serverContent?.outputTranscription) {
                            currentOutputTranscription += message.serverContent.outputTranscription.text;
                        }
                        if (message.serverContent?.turnComplete) {
                            if(currentInputTranscription) {
                                const p = document.createElement('p');
                                p.innerHTML = `<strong>Siz:</strong> ${currentInputTranscription}`;
                                transcriptionEl.appendChild(p);
                            }
                            if(currentOutputTranscription) {
                                const p = document.createElement('p');
                                p.innerHTML = `<strong>AI:</strong> ${currentOutputTranscription}`;
                                transcriptionEl.appendChild(p);
                            }
                            transcriptionEl.scrollTop = transcriptionEl.scrollHeight;
                            currentInputTranscription = '';
                            currentOutputTranscription = '';
                        }
                        
                        const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                        if (audioData) {
                            nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
                            const audioBuffer = await decodeAudioData(decode(audioData), outputAudioContext, 24000, 1);
                            const source = outputAudioContext.createBufferSource();
                            source.buffer = audioBuffer;
                            source.connect(outputAudioContext.destination);
                            source.start(nextStartTime);
                            nextStartTime += audioBuffer.duration;
                        }
                    },
                    onclose: () => {
                        statusEl.innerHTML = `<span class="w-3 h-3 rounded-full bg-gray-500"></span><p>Bağlantı kapandı.</p>`;
                        cleanUp();
                    },
                    onerror: (e) => {
                        console.error(e);
                        statusEl.innerHTML = `<span class="w-3 h-3 rounded-full bg-red-500"></span><p>Hata!</p>`;
                        errorEl.textContent = "Bir bağlantı hatası oluştu.";
                        errorEl.classList.remove('hidden');
                        stopConversation();
                    },
                }
            });

        } catch (e) {
            handleApiError(e, errorEl);
            statusEl.innerHTML = `<span class="w-3 h-3 rounded-full bg-red-500"></span><p>Başlatılamadı</p>`;
            stopConversation();
        }
    }

    function cleanUp() {
        scriptProcessor?.disconnect();
        scriptProcessor = null;
        mediaStreamSource?.disconnect();
        mediaStreamSource = null;
        inputAudioContext?.close();
        inputAudioContext = null;
        outputAudioContext?.close();
        outputAudioContext = null;
        stream?.getTracks().forEach(track => track.stop());
        stream = null;
        
        startBtn.disabled = false;
        stopBtn.disabled = true;
    }
    
    function stopConversation() {
        sessionPromise?.then(session => session.close());
        sessionPromise = null;
        cleanUp();
        statusEl.innerHTML = `<span class="w-3 h-3 rounded-full bg-gray-500"></span><p>Durduruldu. Tekrar başlamak için 'Başlat'a basın.</p>`;
    }
}

function initComplexReasoning() {
    const view = document.getElementById('view-COMPLEX_REASONING');
    if (!view) return;
    
    const sendButton = view.querySelector('#cr-send-btn');
    const promptInput = view.querySelector('#cr-prompt');
    const messagesContainer = view.querySelector('#cr-messages');
    const errorContainer = view.querySelector('#cr-error');
    
    let messages = [];
    let isLoading = false;
    
    const handleSendMessage = async () => {
        const prompt = promptInput.value.trim();
        if (!prompt || isLoading) return;

        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        isLoading = true;
        sendButton.disabled = true;
        sendButton.innerHTML = '';
        sendButton.appendChild(createSpinner());

        const userMessage = { role: 'user', parts: [{ text: prompt }] };
        messages.push(userMessage);
        
        const userMessageDiv = document.createElement('div');
        userMessageDiv.className = 'flex justify-end';
        userMessageDiv.innerHTML = `<div class="max-w-2xl p-4 rounded-2xl bg-blue-600 text-white rounded-br-none"><div class="prose prose-invert max-w-none">${marked.parse(prompt)}</div></div>`;
        messagesContainer.appendChild(userMessageDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
        
        promptInput.value = '';
        errorContainer.classList.add('hidden');

        try {
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            const result = await ai.models.generateContentStream({
                model: 'gemini-3-pro-preview', // Updated to latest recommended model for complex reasoning
                contents: messages,
            });

            let modelResponse = '';
            const modelMessageDiv = document.createElement('div');
            modelMessageDiv.className = 'flex justify-start';
            modelMessageDiv.innerHTML = `<div class="max-w-2xl p-4 rounded-2xl bg-gray-700 text-gray-200 rounded-bl-none"><div class="prose prose-invert max-w-none model-content"></div></div>`;
            messagesContainer.appendChild(modelMessageDiv);
            const modelContent = modelMessageDiv.querySelector('.model-content');

            for await (const chunk of result) {
                modelResponse += chunk.text;
                modelContent.innerHTML = marked.parse(modelResponse);
                messagesContainer.scrollTop = messagesContainer.scrollHeight;
            }
            messages.push({ role: 'model', parts: [{ text: modelResponse }] });

        } catch (e) {
            handleApiError(e, errorContainer);
        } finally {
            isLoading = false;
            sendButton.disabled = false;
            sendButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-6 h-6"><path stroke-linecap="round" stroke-linejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"></path></svg>`;
        }
    };
    
    sendButton.addEventListener('click', handleSendMessage);
    promptInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    });
}

function initLowLatency() {
    const view = document.getElementById('view-LOW_LATENCY');
    if (!view) return;

    const sendButton = view.querySelector('#ll-send-btn');
    const promptInput = view.querySelector('#ll-prompt');
    const resultContainer = view.querySelector('#ll-result');
    const errorContainer = view.querySelector('#ll-error');
    let isLoading = false;

    const handleSendMessage = async () => {
        const prompt = promptInput.value.trim();
        if (!prompt || isLoading) return;

        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        isLoading = true;
        sendButton.disabled = true;
        sendButton.innerHTML = '';
        sendButton.appendChild(createSpinner());
        resultContainer.innerHTML = '';
        errorContainer.classList.add('hidden');

        try {
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            const result = await ai.models.generateContentStream({
                model: 'gemini-2.5-flash',
                contents: prompt,
            });

            for await (const chunk of result) {
                resultContainer.innerHTML += chunk.text.replace(/\n/g, '<br>');
            }
        } catch (e) {
            handleApiError(e, errorContainer);
        } finally {
            isLoading = false;
            sendButton.disabled = false;
            sendButton.textContent = 'Gönder';
        }
    };

    sendButton.addEventListener('click', handleSendMessage);
    promptInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSendMessage();
        }
    });
}

function initGroundedSearch() {
    const view = document.getElementById('view-GROUNDED_SEARCH');
    if (!view) return;

    const sendButton = view.querySelector('#gs-send-btn');
    const promptInput = view.querySelector('#gs-prompt');
    const resultContainer = view.querySelector('#gs-result-container');
    const resultEl = view.querySelector('#gs-result');
    const sourcesEl = view.querySelector('#gs-sources');
    const errorContainer = view.querySelector('#gs-error');
    const loadingEl = view.querySelector('#gs-loading');

    sendButton.addEventListener('click', async () => {
        const prompt = promptInput.value.trim();
        if (!prompt) return;

        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        sendButton.disabled = true;
        sendButton.innerHTML = '';
        sendButton.appendChild(createSpinner());
        errorContainer.classList.add('hidden');
        resultContainer.classList.add('hidden');
        loadingEl.classList.remove('hidden');
        loadingEl.innerHTML = '';
        loadingEl.appendChild(createSpinner('w-8 h-8'));

        try {
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
                config: {
                    tools: [{ googleSearch: {} }],
                },
            });

            resultEl.innerHTML = marked.parse(response.text);
            sourcesEl.innerHTML = '';
            
            const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
            if (chunks.length > 0) {
                chunks.forEach(chunk => {
                    if(chunk.web) {
                        const a = document.createElement('a');
                        a.href = chunk.web.uri;
                        a.target = '_blank';
                        a.rel = 'noopener noreferrer';
                        a.className = 'block p-3 bg-gray-700/50 rounded-md hover:bg-gray-700 transition-colors';
                        a.innerHTML = `<span class="font-semibold text-blue-400">${chunk.web.title}</span><br><span class="text-xs text-gray-400">${chunk.web.uri}</span>`;
                        sourcesEl.appendChild(a);
                    }
                });
            } else {
                sourcesEl.innerHTML = '<p class="text-gray-400">Bu yanıt için kaynak bulunamadı.</p>';
            }
            resultContainer.classList.remove('hidden');

        } catch (e) {
            handleApiError(e, errorContainer);
        } finally {
            sendButton.disabled = false;
            sendButton.textContent = 'Ara';
            loadingEl.classList.add('hidden');
        }
    });
}

function initGroundedMaps() {
    const view = document.getElementById('view-GROUNDED_MAPS');
    if (!view) return;

    const sendButton = view.querySelector('#gm-send-btn');
    const promptInput = view.querySelector('#gm-prompt');
    const resultContainer = view.querySelector('#gm-result-container');
    const resultEl = view.querySelector('#gm-result');
    const sourcesEl = view.querySelector('#gm-sources');
    const errorContainer = view.querySelector('#gm-error');
    const loadingEl = view.querySelector('#gm-loading');

    sendButton.addEventListener('click', () => {
        loadingEl.classList.remove('hidden');
        loadingEl.innerHTML = 'Konumunuz alınıyor...';
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                performMapSearch(latitude, longitude);
            },
            (error) => {
                errorContainer.textContent = `Konum alınamadı: ${error.message}. Lütfen tarayıcı izinlerini kontrol edin.`;
                errorContainer.classList.remove('hidden');
                loadingEl.classList.add('hidden');
            }
        );
    });

    async function performMapSearch(latitude, longitude) {
        const prompt = promptInput.value.trim();
        if (!prompt) return;

        if (!GEMINI_API_KEY) { await showApiKeySelector(); return; }

        sendButton.disabled = true;
        sendButton.innerHTML = '';
        sendButton.appendChild(createSpinner());
        errorContainer.classList.add('hidden');
        resultContainer.classList.add('hidden');
        loadingEl.classList.remove('hidden');
        loadingEl.innerHTML = '';
        loadingEl.appendChild(createSpinner('w-8 h-8'));

        try {
            const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
                config: {
                    tools: [{ googleMaps: {} }],
                    toolConfig: {
                        retrievalConfig: {
                            latLng: { latitude, longitude }
                        }
                    }
                },
            });

            resultEl.innerHTML = marked.parse(response.text);
            sourcesEl.innerHTML = '';
            
            const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
             if (chunks.length > 0) {
                chunks.forEach(chunk => {
                    if(chunk.maps) {
                        const a = document.createElement('a');
                        a.href = chunk.maps.uri;
                        a.target = '_blank';
                        a.rel = 'noopener noreferrer';
                        a.className = 'block p-3 bg-gray-700/50 rounded-md hover:bg-gray-700 transition-colors';
                        a.innerHTML = `<span class="font-semibold text-blue-400">${chunk.maps.title}</span><br><span class="text-xs text-gray-400">${chunk.maps.uri}</span>`;
                        sourcesEl.appendChild(a);
                    }
                });
            } else {
                sourcesEl.innerHTML = '<p class="text-gray-400">Bu yanıt için kaynak bulunamadı.</p>';
            }

            resultContainer.classList.remove('hidden');

        } catch (e) {
            handleApiError(e, errorContainer);
        } finally {
            sendButton.disabled = false;
            sendButton.textContent = 'Ara';
            loadingEl.classList.add('hidden');
        }
    }
}