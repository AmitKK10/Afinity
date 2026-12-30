import React from 'react';
import { CategoryLibraryWorkspace } from '../../components/categories/CategoryLibraryWorkspace';

interface CategoriesPageProps {
  onToast?: (message: string) => void;
}

export const CategoriesPage: React.FC<CategoriesPageProps> = ({ onToast }) => {
  return <CategoryLibraryWorkspace onToast={onToast} />;
};
