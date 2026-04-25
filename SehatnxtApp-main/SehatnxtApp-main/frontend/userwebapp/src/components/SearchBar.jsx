import React from 'react';
import { Search } from 'lucide-react';

const SearchBar = ({ value, onChange }) => {
    return (
        <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-200 flex items-center mx-4 md:mx-6 my-6 max-w-7xl md:mx-auto">
            <Search className="ml-3 text-slate-400" size={24} />
            <input
                className="w-full p-3 bg-transparent outline-none text-lg text-slate-700 placeholder:text-slate-400"
                placeholder="Search doctors, specialties, or symptoms..."
                value={value}
                onChange={onChange}
            />
        </div>
    );
};

export default SearchBar;