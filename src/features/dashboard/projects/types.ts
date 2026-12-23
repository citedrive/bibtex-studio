interface User {
    id: string;
    username?: string;
    email: string;
}

export interface ProjectPermission {
    permissions: string[];
    user: User;
}

type List = {
    id: string;
    name: string;
};

export type Creator = {
    pk: string;
};

export interface Permission {
    user: User;
    permissions: string[];
}

type Project = {
    id: string;
    name: string;
    shareLink: string;
    permissions: ProjectPermission[];
    listSet: List[];
    creator: Creator;
    created: string;
    entriesCount: number;
};

export interface ProjectProps {
    id: string;
    name: string;
    permissions: Permission[];
    entriesCount?: number;
    creator: string;
    created: string
}

export type QueryResult = {
    projects: Project[];
};


