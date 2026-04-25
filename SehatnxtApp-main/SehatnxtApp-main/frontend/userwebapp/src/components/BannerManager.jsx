import React from 'react';
import { useNavigate } from 'react-router-dom';
import BannerCard from './BannerCard';
import doctorBanner from "../assets/public/sonal_mam_doctor.png";

const BannerManager = () => {
    const navigate = useNavigate();

    return (
        <div className="w-full pb-6 pt-2">
            <div className="w-full max-w-[800px] mx-auto transition-all">
                <BannerCard
                    title="In-Hospital Consultation"
                    btnText="Book Now"
                    bgColor="bg-[#F3E8FF]"
                    btnColor="bg-[#3B82F6]"
                    img={doctorBanner}
                    showLiveTrackingBadge={true}
                    onPress={() => navigate('/doctors')}
                />
            </div>
        </div>
    );
};

export default BannerManager;