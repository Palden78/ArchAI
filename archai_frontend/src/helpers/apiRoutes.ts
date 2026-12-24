export const API_ROUTES = {
    //ENDPOINTS FOR AUTH
    REGISTER: '/user/create',
    TOKEN: '/user/oauth2/getAccessToken',

    //ENDPOINTS FOR DOCUMENT STORES
    DOCUMENT_STORE : '/documentStore',
    CREATE_DOCUMENT_STORE : '/documentStore/create',
    GET_ALL_DOCUMENT_STORES: '/documentStore/all',
    ADD_DOCS_TO_DOCUMENT_STORE: '/documentStore/add',
    DOCUMENT_STORE_SEARCH: '/documentStore/search',

    //ENDPOINTS FOR BUCKET
    BUCKET_UPLOAD: '/bucket/upload',
    BUCKET_LIST_ALL: '/bucket/list/all',
    BUCKET_DOWNLOAD_DOCUMENT: '/bucket/documents/download',
    BUCKET_DELETE_DOCUMENTS: '/bucket/documents',
    BUCKET_PROCESS_DOCUMENTS: '/bucket/process',
    BUCKET_REPROCESS_DOCUMENTS: '/bucket/reprocess',


    //New conversation endpoints
    CONVERSATION: '/conversation',
    CONVERSATION_NEW: '/conversation/create',
    CONVERSATION_LIST:'/conversation/list',
    CONVERSATION_DETAILS: '/conversation/details',
    CONVERSATION_TRACES: '/conversation/traces',

} as const;
