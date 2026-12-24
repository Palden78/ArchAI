import { api } from "./unifiedAPI";
import { API_ROUTES } from "./apiRoutes";
import { buildUrlWithParams } from "./queryParamHelper";
import { ConversationTraceRequest } from "@/types/chat";


export const apiService = {

    //auth operations
    auth:{
        register: (userData: any) => {
            return api.post(API_ROUTES.REGISTER, userData);
        },

        login: (credentials: { username: string; password: string }) => 
            api.post(API_ROUTES.TOKEN, 
                new URLSearchParams({
                    username: credentials.username,
                    password: credentials.password,
                }), 
                {
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded",
                    },
                }
            ),
    },

    //operations on document stores
    documentStore:{
        getAll: ()=> api.get(API_ROUTES.GET_ALL_DOCUMENT_STORES),
        createNew: (data: any) => {
            return api.post(API_ROUTES.CREATE_DOCUMENT_STORE, data);
        },
        deleteBYID : (id:number) => {
            const urlWithParams = buildUrlWithParams(API_ROUTES.DOCUMENT_STORE, { documentStoreId: id });
            return api.delete(urlWithParams);
        },
        getById: (id:number)=>{
            // Convert id to query string parameter
            const queryParams = new URLSearchParams({documentStoreId: id.toString()}).toString();
            const urlWithParams = `${API_ROUTES.DOCUMENT_STORE}?${queryParams}`;
            return api.get(urlWithParams);
        },
        addDocuments: (data: { documentStoreId: number; documentsIds: number[] }) =>
            api.post(API_ROUTES.ADD_DOCS_TO_DOCUMENT_STORE, data),

        search: (data: { documentStoreId: number; query: string; k?: number }) =>
            api.post(API_ROUTES.DOCUMENT_STORE_SEARCH, data),

    },

    //Operations on bucket
    bucket:{
        upload: (formData: FormData) =>
            api.post(API_ROUTES.BUCKET_UPLOAD, formData),
        list_all : () => api.get(API_ROUTES.BUCKET_LIST_ALL),
        deleteDocuments: (data: { documentIds: number[] }) =>
            api.delete(API_ROUTES.BUCKET_DELETE_DOCUMENTS, { data }),
        processDocuments: (data: { documentIds: number[] }) =>
            api.post(API_ROUTES.BUCKET_PROCESS_DOCUMENTS, data),
        reprocessDocuments: (data: { documentIds: number[] }) =>
            api.post(API_ROUTES.BUCKET_REPROCESS_DOCUMENTS, data),
    },

    //operations on chats/conversations
    conversation: {
        createNew : (data: any)=> api.post(API_ROUTES.CONVERSATION_NEW, data),
        conversationListAll : ()=> api.get(API_ROUTES.CONVERSATION_LIST),
        deleteById: (id: number) => {
            const queryParams = new URLSearchParams({chatId: id.toString()}).toString();
            return api.delete(`${API_ROUTES.CONVERSATION}?${queryParams}`);
        },
        getById: (id:number)=>{
            // Convert id to query string parameter
            const queryParams = new URLSearchParams({chatId: id.toString()}).toString();
            const urlWithParams = `${API_ROUTES.CONVERSATION_DETAILS}?${queryParams}`;
            return api.get(urlWithParams);
        },
        traces: (data: ConversationTraceRequest) =>
            api.post(API_ROUTES.CONVERSATION_TRACES, data),
    },


    
}
